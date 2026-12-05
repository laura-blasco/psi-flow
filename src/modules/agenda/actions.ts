"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { NOT_FOUND_STATE, dbErrorState, saved } from "@/lib/forms/action-result";
import { formDataToObject, toFieldErrors, uuid, type FormState } from "@/lib/forms/form-state";

import { appointmentSchema, paidSchema, statusSchema } from "./schemas";
import { instantToZoned, zonedToInstant } from "./time";

const DEFAULT_DURATION = 50;

function revalidate() {
  revalidatePath("/agenda", "layout");
  revalidatePath("/painel");
  revalidatePath("/financeiro");
}

/**
 * Cria ou altera uma consulta. Valor e duração vêm do serviço quando não são
 * digitados; taxa e prazo vêm do canal e ficam COPIADOS na consulta: mudar o
 * canal depois não reescreve o histórico. Taxa, líquido e data prevista são
 * calculados pelo banco.
 */
export async function saveAppointment(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formDataToObject(formData);
  const parsed = appointmentSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error), values: raw };
  const input = parsed.data;

  const { workspace, supabase } = await requireWorkspace();

  const [service, channel, existing] = await Promise.all([
    input.serviceId
      ? supabase
          .from("services")
          .select("price_cents, duration_minutes")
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
          .select("channel_id")
          .eq("id", input.id)
          .eq("workspace_id", workspace.id)
          .maybeSingle()
      : null,
  ]);
  if (input.serviceId && !service?.data) return { fieldErrors: { serviceId: "Serviço não encontrado." }, values: raw };
  if (input.channelId && !channel?.data) return { fieldErrors: { channelId: "Canal não encontrado." }, values: raw };
  if (input.id && !existing?.data) return NOT_FOUND_STATE;

  const duration = input.durationMinutes ?? service?.data?.duration_minutes ?? DEFAULT_DURATION;
  const startsAt = zonedToInstant(input.date, input.time, workspace.timezone);
  const endsAt = new Date(startsAt.getTime() + duration * 60_000);

  // Horário que bate com outra consulta: avisa uma vez; tocar de novo confirma.
  // A chave muda se o dia, a hora ou a duração mudarem, e aí confere de novo.
  const conflictKey = `${input.date}T${input.time}+${duration}`;
  if (raw.confirmarConflito !== conflictKey) {
    let clashQuery = supabase
      .from("appointments")
      .select("starts_at, ends_at")
      .eq("workspace_id", workspace.id)
      .neq("status", "cancelled")
      .lt("starts_at", endsAt.toISOString())
      .gt("ends_at", startsAt.toISOString())
      .order("starts_at")
      .limit(1);
    if (input.id) clashQuery = clashQuery.neq("id", input.id);
    const { data: clash } = await clashQuery;
    const first = clash?.[0];
    if (first) {
      const from = instantToZoned(first.starts_at, workspace.timezone).time;
      const to = instantToZoned(first.ends_at, workspace.timezone).time;
      return {
        fieldErrors: {
          form: `Este horário bate com outra consulta (${from}–${to}). Toque de novo para marcar mesmo assim.`,
        },
        values: { ...raw, confirmarConflito: conflictKey },
      };
    }
  }

  const row = {
    patient_id: input.patientId,
    title: input.title,
    service_id: input.serviceId,
    office_id: input.officeId,
    channel_id: input.channelId,
    modality: input.modality,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    price_cents: input.price ?? service?.data?.price_cents ?? 0,
    notes: input.notes,
  };

  // Copia as condições do canal só ao marcar ou ao trocar de canal.
  const channelChanged = !input.id || existing?.data?.channel_id !== input.channelId;
  const channelTerms = channelChanged
    ? {
        fee_bps: channel?.data?.fee_bps ?? 0,
        fee_fixed_cents: channel?.data?.fee_fixed_cents ?? 0,
        payout_days: channel?.data?.payout_days ?? 0,
      }
    : {};

  if (input.id) {
    const { data, error } = await supabase
      .from("appointments")
      .update({ ...row, ...channelTerms })
      .eq("id", input.id)
      .eq("workspace_id", workspace.id)
      .select("id");
    if (error) return dbErrorState(error, "saveAppointment");
    if (!data.length) return NOT_FOUND_STATE;
    revalidate();
    return saved("Consulta atualizada.");
  }

  const { error } = await supabase.from("appointments").insert({ ...row, ...channelTerms, workspace_id: workspace.id });
  if (error) return dbErrorState(error, "saveAppointment");
  revalidate();
  redirect(`/agenda?dia=${input.date}&aviso=marcada`);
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

/** Um toque: marca ou desmarca como paga. */
export async function setAppointmentPaid(formData: FormData): Promise<void> {
  const parsed = paidSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return;
  const { workspace, supabase } = await requireWorkspace();
  const { error } = await supabase
    .from("appointments")
    .update({ paid_at: parsed.data.paid ? new Date().toISOString() : null })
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
  if (!data.length) return { error: "Cancele a consulta antes de apagar." };
  revalidate();
  redirect(/^\d{4}-\d{2}-\d{2}$/.test(back) ? `/agenda?dia=${back}&aviso=apagada` : "/agenda?aviso=apagada");
}
