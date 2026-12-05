"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { NOT_FOUND_STATE, dbErrorState, saved } from "@/lib/forms/action-result";
import { formDataToObject, toFieldErrors, uuid, type FormState } from "@/lib/forms/form-state";

import { suggestedPrice, type PricedService, type ServicePricing } from "@/modules/servicos/cobranca";

import type { DaySchedule } from "./horarios-do-dia";
import { packageFit, packageFitMessage } from "./pacote-marcacao";
import { loadDaySchedule } from "./queries";
import { competes, findClashes, recurrenceDates, shiftDate, type BookingSpace, type Recurrence } from "./recorrencia";
import { appointmentSchema, idSchema, paidSchema, statusSchema } from "./schemas";
import {
  addDays,
  formatDayLabel,
  instantToZoned,
  isLocalDate,
  minutesBetween,
  zonedToInstant,
  type LocalDate,
} from "./time";

const DEFAULT_DURATION = 50;

function toPriced(s: { pricing: ServicePricing; price_cents: number }): PricedService {
  return { pricing: s.pricing, priceCents: s.price_cents };
}

function revalidate() {
  revalidatePath("/agenda", "layout");
  revalidatePath("/pacientes", "layout");
  revalidatePath("/painel");
  revalidatePath("/financeiro");
}

type Target = { id?: string; date: LocalDate; start: Date; end: Date };

/**
 * Cria ou altera uma consulta. Valor e duração vêm do serviço quando não são
 * digitados; taxa e prazo vêm do canal e ficam COPIADOS na consulta: mudar o
 * canal depois não reescreve o histórico. Taxa, líquido e data prevista são
 * calculados pelo banco.
 *
 * Ao marcar, "Repetir" cria uma série (semanal ou quinzenal) de uma vez. Ao
 * editar uma consulta da série, "esta e as próximas" leva a mudança para as
 * próximas ainda agendadas (realizadas, faltas e canceladas ficam como estão).
 */
export async function saveAppointment(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formDataToObject(formData);
  const parsed = appointmentSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error), values: raw };
  const input = parsed.data;

  const { workspace, supabase } = await requireWorkspace();
  const tz = workspace.timezone;

  const [service, channel, existing] = await Promise.all([
    input.serviceId
      ? supabase
          .from("services")
          .select("name, price_cents, duration_minutes, kind, pricing, package_sessions")
          .eq("id", input.serviceId)
          .eq("workspace_id", workspace.id)
          .maybeSingle()
      : null,
    input.channelId
      ? supabase
          .from("channels")
          .select("fee_bps, fee_fixed_cents, payout_days")
          .eq("id", input.channelId)
          .eq("workspace_id", workspace.id)
          .maybeSingle()
      : null,
    input.id
      ? supabase
          .from("appointments")
          .select("channel_id, series_id, starts_at, package_id")
          .eq("id", input.id)
          .eq("workspace_id", workspace.id)
          .maybeSingle()
      : null,
  ]);
  if (input.serviceId && !service?.data) return { fieldErrors: { serviceId: "Serviço não encontrado." }, values: raw };
  if (input.channelId && !channel?.data) return { fieldErrors: { channelId: "Canal não encontrado." }, values: raw };
  const current = existing?.data;
  if (input.id && !current) return NOT_FOUND_STATE;
  const svc = service?.data ?? null;

  // O serviço decide se é sublocação; sem serviço, vale o que a tela escolheu.
  const kind = svc?.kind ?? input.kind;
  if (kind === "room_rental") {
    // Sublocação não tem paciente: é de outra profissional (o banco também exige).
    input.patientId = null;
    input.newPatientName = null;
    if (!input.title) return { fieldErrors: { title: "Quem subloca a sala?" }, values: raw };
  }

  const duration = input.durationMinutes ?? service?.data?.duration_minutes ?? DEFAULT_DURATION;
  const slot = (date: LocalDate) => {
    const start = zonedToInstant(date, input.time, tz);
    return { date, start, end: new Date(start.getTime() + duration * 60_000) };
  };

  // Quais consultas esta ação cria ou altera.
  const rule: Recurrence | null =
    !input.id && input.repeat
      ? {
          intervalWeeks: Number(input.repeat) as 1 | 2,
          end:
            input.endKind === "until" && input.until
              ? { kind: "until", until: input.until }
              : { kind: "count", count: input.count ?? 2 },
        }
      : null;
  let targets: Target[];
  if (!input.id) {
    targets = (rule ? recurrenceDates(input.date, rule) : [input.date]).map(slot);
  } else {
    targets = [{ id: input.id, ...slot(input.date) }];
    if (input.scope === "following" && current?.series_id) {
      const { data: following } = await supabase
        .from("appointments")
        .select("id, starts_at")
        .eq("workspace_id", workspace.id)
        .eq("series_id", current.series_id)
        .eq("status", "scheduled")
        .gt("starts_at", current.starts_at)
        .order("starts_at");
      const fromDate = instantToZoned(current.starts_at, tz).date;
      for (const f of following ?? []) {
        targets.push({ id: f.id, ...slot(shiftDate(instantToZoned(f.starts_at, tz).date, fromDate, input.date)) });
      }
    }
  }

  // Pacote: usa um existente (conferindo os encontros que sobram) ou cria um ao
  // marcar. Encontros e valor vêm pré-preenchidos do cadastro, mas a pessoa pode
  // mudá-los aqui; no pacote existente, a mudança vale para o pacote inteiro.
  let packageId: string | null = null;
  let newPackage = false;
  let packageEdit: { id: string; before: { sessions_total: number; price_cents: number } } | null = null;
  const packagePatch: { sessions_total?: number; price_cents?: number } = {};
  if (svc?.pricing === "package") {
    if (input.packageId) {
      const { data: pkg } = await supabase
        .from("packages")
        .select("id, sessions_total, price_cents, cancelled_at, appointments(id, status)")
        .eq("id", input.packageId)
        .eq("workspace_id", workspace.id)
        .maybeSingle();
      if (!pkg) return { fieldErrors: { packageId: "Pacote não encontrado." }, values: raw };
      if (pkg.cancelled_at && !(input.id && current?.package_id === pkg.id)) {
        return { fieldErrors: { packageId: "Este pacote foi cancelado." }, values: raw };
      }
      const own = new Set(targets.flatMap((t) => (t.id ? [t.id] : [])));
      const usedByOthers = pkg.appointments.filter((a) => a.status !== "cancelled" && !own.has(a.id)).length;
      const total = input.packageSessions ?? pkg.sessions_total;
      const fit = packageFit(total, usedByOthers, targets.length);
      if (!fit.ok) {
        return fit.reason === "below_used"
          ? { fieldErrors: { packageSessions: packageFitMessage(fit, total) }, values: raw }
          : { fieldErrors: { form: packageFitMessage(fit, total) }, values: raw };
      }
      if (total !== pkg.sessions_total) packagePatch.sessions_total = total;
      if (input.price !== null && input.price !== pkg.price_cents) packagePatch.price_cents = input.price;
      if (Object.keys(packagePatch).length) {
        packageEdit = { id: pkg.id, before: { sessions_total: pkg.sessions_total, price_cents: pkg.price_cents } };
      }
      packageId = pkg.id;
    } else if (input.id) {
      return { fieldErrors: { packageId: "Escolha o pacote deste atendimento." }, values: raw };
    } else {
      const total = input.packageSessions ?? svc.package_sessions ?? 1;
      const fit = packageFit(total, 0, targets.length);
      if (!fit.ok) return { fieldErrors: { form: packageFitMessage(fit, total) }, values: raw };
      newPackage = true;
    }
  }

  // Horário que bate com outra consulta: avisa uma vez; tocar de novo confirma.
  // A chave muda se dia, hora, duração ou repetição mudarem, e aí confere de novo.
  const conflictKey = [
    `${input.date}T${input.time}+${duration}`,
    input.repeat,
    input.endKind,
    input.count ?? "",
    input.until ?? "",
    input.scope,
  ].join("|");
  if (raw.confirmarConflito !== conflictKey) {
    const message = await clashMessage(supabase, workspace.id, tz, targets, { kind, office_id: input.officeId });
    if (message) {
      return { fieldErrors: { form: message }, values: { ...raw, confirmarConflito: conflictKey } };
    }
  }

  // Paciente nova cadastrada na própria marcação: cria agora (depois do aviso de
  // conflito, para não duplicar ao confirmar) e desfaz se a consulta falhar.
  let createdPatientId: string | null = null;
  if (!input.patientId && input.newPatientName) {
    const { data: patient, error } = await supabase
      .from("patients")
      .insert({ workspace_id: workspace.id, full_name: input.newPatientName })
      .select("id")
      .single();
    if (error) return dbErrorState(error, "saveAppointment");
    createdPatientId = patient.id;
  }
  // O RLS só deixa apagar paciente arquivada: arquiva e então apaga.
  const undoNewPatient = async () => {
    if (!createdPatientId) return;
    const archivedAt = new Date().toISOString();
    await supabase.from("patients").update({ archived_at: archivedAt }).eq("id", createdPatientId);
    await supabase.from("patients").delete().eq("id", createdPatientId);
  };

  // Pacote novo (serviço de pacote, sem escolher um existente): uma entrada só no
  // financeiro, com o valor digitado (ou o do serviço) e as condições do canal.
  if (newPackage && svc) {
    const { data: pkg, error } = await supabase
      .from("packages")
      .insert({
        workspace_id: workspace.id,
        patient_id: input.patientId ?? createdPatientId,
        title: input.patientId || createdPatientId ? null : input.title,
        service_id: input.serviceId,
        office_id: input.officeId,
        channel_id: input.channelId,
        kind,
        name: svc.name,
        sessions_total: input.packageSessions ?? svc.package_sessions ?? 1,
        price_cents: input.price ?? svc.price_cents,
        fee_bps: channel?.data?.fee_bps ?? 0,
        fee_fixed_cents: channel?.data?.fee_fixed_cents ?? 0,
        payout_days: channel?.data?.payout_days ?? 0,
      })
      .select("id")
      .single();
    if (error) {
      await undoNewPatient();
      return dbErrorState(error, "saveAppointment");
    }
    packageId = pkg.id;
  }
  const createdPackageId = newPackage ? packageId : null;

  // Pacote existente com encontros ou valor mudados agora: grava antes dos
  // atendimentos (o banco confere o limite pelo total novo) e volta se falhar.
  if (packageEdit) {
    const { error } = await supabase
      .from("packages")
      .update(packagePatch)
      .eq("id", packageEdit.id)
      .eq("workspace_id", workspace.id);
    if (error) {
      await undoNewPatient();
      return dbErrorState(error, "saveAppointment");
    }
  }

  const undoPatient = async () => {
    // O pacote recém-criado não tem encontros: o banco deixa apagar.
    if (createdPackageId) await supabase.from("packages").delete().eq("id", createdPackageId);
    if (packageEdit) {
      await supabase
        .from("packages")
        .update(packageEdit.before)
        .eq("id", packageEdit.id)
        .eq("workspace_id", workspace.id);
    }
    await undoNewPatient();
  };

  const fields = {
    patient_id: input.patientId ?? createdPatientId,
    title: input.title,
    service_id: input.serviceId,
    office_id: input.officeId,
    channel_id: input.channelId,
    modality: input.modality,
    // Com pacote, o dinheiro está no pacote: a consulta fica com valor zero.
    price_cents: packageId ? 0 : (input.price ?? (svc ? suggestedPrice(toPriced(svc), duration) : 0)),
    kind,
    package_id: packageId,
    notes: input.notes,
  };

  // Copia as condições do canal só ao marcar ou ao trocar de canal.
  const channelChanged = !input.id || current?.channel_id !== input.channelId;
  const channelTerms = channelChanged
    ? {
        fee_bps: channel?.data?.fee_bps ?? 0,
        fee_fixed_cents: channel?.data?.fee_fixed_cents ?? 0,
        payout_days: channel?.data?.payout_days ?? 0,
      }
    : {};

  if (input.id) {
    const results = await Promise.all(
      targets.map((t) =>
        supabase
          .from("appointments")
          .update({ ...fields, ...channelTerms, starts_at: t.start.toISOString(), ends_at: t.end.toISOString() })
          .eq("id", t.id!)
          .eq("workspace_id", workspace.id)
          .select("id"),
      ),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      await undoPatient();
      return dbErrorState(failed.error, "saveAppointment");
    }
    if (!results[0]?.data?.length) {
      await undoPatient();
      return NOT_FOUND_STATE;
    }
    revalidate();
    const others = targets.length - 1;
    return saved(
      others > 0
        ? `Atendimento e ${others === 1 ? "o próximo atualizados" : `os ${others} próximos atualizados`}.`
        : "Atendimento atualizado.",
    );
  }

  let seriesId: string | null = null;
  if (rule && targets.length > 1) {
    const { data: series, error } = await supabase
      .from("appointment_series")
      .insert({ workspace_id: workspace.id, interval_weeks: rule.intervalWeeks })
      .select("id")
      .single();
    if (error) {
      await undoPatient();
      return dbErrorState(error, "saveAppointment");
    }
    seriesId = series.id;
  }

  const { error } = await supabase.from("appointments").insert(
    targets.map((t) => ({
      ...fields,
      ...channelTerms,
      workspace_id: workspace.id,
      series_id: seriesId,
      starts_at: t.start.toISOString(),
      ends_at: t.end.toISOString(),
    })),
  );
  if (error) {
    if (seriesId) await supabase.from("appointment_series").delete().eq("id", seriesId);
    await undoPatient();
    return dbErrorState(error, "saveAppointment");
  }
  revalidate();
  const aviso = seriesId ? "serie" : "marcada";
  redirect(`/agenda?dia=${input.date}&aviso=${createdPatientId ? `${aviso}-paciente` : aviso}`);
}

const dayScheduleSchema = z.string().refine(isLocalDate);

/**
 * Horários de um dia para a linha do tempo da marcação (ao trocar de dia no
 * formulário). Só leitura; a RLS limita ao espaço da usuária. null = falhou.
 */
export async function fetchDaySchedule(day: string): Promise<DaySchedule | null> {
  const parsed = dayScheduleSchema.safeParse(day);
  if (!parsed.success) return null;
  const ctx = await requireWorkspace();
  try {
    return await loadDaySchedule(ctx, parsed.data);
  } catch {
    return null;
  }
}

type Supabase = Awaited<ReturnType<typeof requireWorkspace>>["supabase"];

/** Texto do aviso quando algum horário bate com outra consulta; null = livre. */
async function clashMessage(
  supabase: Supabase,
  workspaceId: string,
  tz: string,
  targets: Target[],
  space: BookingSpace,
): Promise<string | null> {
  if (!targets.length) return null;
  const from = new Date(Math.min(...targets.map((t) => t.start.getTime())));
  const to = new Date(Math.max(...targets.map((t) => t.end.getTime())));
  const { data } = await supabase
    .from("appointments")
    .select("id, starts_at, ends_at, kind, office_id")
    .eq("workspace_id", workspaceId)
    .neq("status", "cancelled")
    .lt("starts_at", to.toISOString())
    .gt("ends_at", from.toISOString())
    .order("starts_at")
    .limit(1000);
  const own = new Set(targets.flatMap((t) => (t.id ? [t.id] : [])));
  // Consulta disputa o horário da psicóloga; sublocação disputa a sala.
  const busy = (data ?? []).filter((b) => competes(space, b));
  const clashes = findClashes(targets, busy, own);
  if (!clashes.length) return null;

  if (targets.length === 1) {
    const t = targets[0]!;
    const hit = busy.find(
      (b) => !own.has(b.id) && Date.parse(b.starts_at) < t.end.getTime() && Date.parse(b.ends_at) > t.start.getTime(),
    )!;
    const a = instantToZoned(hit.starts_at, tz).time;
    const b = instantToZoned(hit.ends_at, tz).time;
    return `Este horário bate com outro atendimento (${a}–${b}). Toque de novo para marcar mesmo assim.`;
  }
  const shown = clashes.slice(0, 3).map((i) => formatDayLabel(targets[i]!.date));
  const more = clashes.length > 3 ? ` e mais ${clashes.length - 3}` : "";
  const what = clashes.length === 1 ? "1 data bate" : `${clashes.length} datas batem`;
  return `${what} com outro atendimento (${shown.join("; ")}${more}). Toque de novo para salvar mesmo assim.`;
}

/**
 * Um toque: marca a mesma consulta uma semana depois, no mesmo horário.
 * Se o horário estiver ocupado, abre a marcação já preenchida para ajustar.
 */
export async function repeatAppointment(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = idSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;
  const { workspace, supabase } = await requireWorkspace();
  const tz = workspace.timezone;

  const { data: appt } = await supabase
    .from("appointments")
    .select(
      "id, patient_id, title, service_id, office_id, channel_id, modality, starts_at, ends_at, price_cents, fee_bps, fee_fixed_cents, payout_days, notes, kind, package_id",
    )
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .maybeSingle();
  if (!appt) return NOT_FOUND_STATE;

  const { date, time } = instantToZoned(appt.starts_at, tz);
  const nextDate = addDays(date, 7);
  const start = zonedToInstant(nextDate, time, tz);
  const end = new Date(start.getTime() + minutesBetween(appt.starts_at, appt.ends_at) * 60_000);

  const target = { date: nextDate, start, end };
  if (await clashMessage(supabase, workspace.id, tz, [target], { kind: appt.kind, office_id: appt.office_id })) {
    redirect(`/agenda/nova?copiar=${appt.id}&dia=${nextDate}&conflito=1`);
  }

  // Pacote: só repete se ainda sobrar encontro (o banco também confere).
  if (appt.package_id) {
    const { data: pkg } = await supabase
      .from("packages")
      .select("sessions_total, cancelled_at, appointments(status)")
      .eq("id", appt.package_id)
      .eq("workspace_id", workspace.id)
      .maybeSingle();
    const used = pkg?.appointments.filter((a) => a.status !== "cancelled").length ?? 0;
    if (!pkg || pkg.cancelled_at || used >= pkg.sessions_total) {
      return {
        error:
          "O pacote deste atendimento já usou todos os encontros. Aumente os encontros do pacote ou marque pela agenda com um pacote novo.",
      };
    }
  }

  // Condições atuais do canal (a taxa pode ter mudado desde a última consulta).
  const { data: channel } = appt.channel_id
    ? await supabase
        .from("channels")
        .select("fee_bps, fee_fixed_cents, payout_days")
        .eq("id", appt.channel_id)
        .eq("workspace_id", workspace.id)
        .maybeSingle()
    : { data: null };

  const { error } = await supabase.from("appointments").insert({
    workspace_id: workspace.id,
    patient_id: appt.patient_id,
    title: appt.title,
    service_id: appt.service_id,
    office_id: appt.office_id,
    channel_id: appt.channel_id,
    modality: appt.modality,
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    price_cents: appt.price_cents,
    fee_bps: channel?.fee_bps ?? appt.fee_bps,
    fee_fixed_cents: channel?.fee_fixed_cents ?? appt.fee_fixed_cents,
    payout_days: channel?.payout_days ?? appt.payout_days,
    notes: appt.notes,
    kind: appt.kind,
    package_id: appt.package_id,
  });
  if (error) return dbErrorState(error, "repeatAppointment");
  revalidate();
  return saved(`Marcada para ${formatDayLabel(nextDate)}, às ${time}.`);
}

/** Cancela esta consulta e as próximas agendadas da mesma série. */
export async function cancelFollowing(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = idSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;
  const { workspace, supabase } = await requireWorkspace();

  const { data: appt } = await supabase
    .from("appointments")
    .select("series_id, starts_at")
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .maybeSingle();
  if (!appt?.series_id) return NOT_FOUND_STATE;

  const { error } = await supabase
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("workspace_id", workspace.id)
    .eq("series_id", appt.series_id)
    .eq("status", "scheduled")
    .gte("starts_at", appt.starts_at);
  if (error) return dbErrorState(error, "cancelFollowing");
  revalidate();
  redirect(`/agenda?dia=${instantToZoned(appt.starts_at, workspace.timezone).date}&aviso=serie-cancelada`);
}

/** Um toque: realizada, falta, cancelada ou de volta para agendada. */
export async function setAppointmentStatus(formData: FormData): Promise<void> {
  const parsed = statusSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return;
  const { workspace, supabase } = await requireWorkspace();
  const { error } = await supabase
    .from("appointments")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id);
  if (error) dbErrorState(error, "setAppointmentStatus");
  revalidate();
}

/** Pago agora (com a conta escolhida, se veio) ou não pago. */
function pagamento(p: { paid: boolean; accountId: string | null }) {
  if (!p.paid) return { paid_at: null };
  const paid_at = new Date().toISOString();
  return p.accountId ? { paid_at, account_id: p.accountId } : { paid_at };
}

/** Um toque: marca ou desmarca como paga (com a conta escolhida, quando há contas). */
export async function setAppointmentPaid(formData: FormData): Promise<void> {
  const parsed = paidSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return;
  const { workspace, supabase } = await requireWorkspace();
  const { error } = await supabase
    .from("appointments")
    .update(pagamento(parsed.data))
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id);
  if (error) dbErrorState(error, "setAppointmentPaid");
  revalidate();
}

/** Apaga de vez: o banco só permite se a consulta já estiver cancelada. */
export async function deleteAppointment(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = uuid.safeParse(formData.get("id"));
  if (!parsed.success) return NOT_FOUND_STATE;
  const back = String(formData.get("dia") ?? "");
  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("appointments")
    .delete()
    .eq("id", parsed.data)
    .eq("workspace_id", workspace.id)
    .eq("status", "cancelled")
    .select("id");
  if (error) return dbErrorState(error, "deleteAppointment");
  if (!data.length) return { error: "Cancele o atendimento antes de apagar." };
  revalidate();
  redirect(/^\d{4}-\d{2}-\d{2}$/.test(back) ? `/agenda?dia=${back}&aviso=apagada` : "/agenda?aviso=apagada");
}
