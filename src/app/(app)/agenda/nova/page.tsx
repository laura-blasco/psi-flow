import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { centsToInput } from "@/lib/format/money";
import { AppointmentForm, type FormInitial } from "@/modules/agenda/appointment-form";
import { loadDayCounts, loadDaySchedule, loadFormOptions } from "@/modules/agenda/queries";
import { KeyboardShortcuts } from "@/modules/agenda/shortcuts";
import {
  addDays,
  instantToZoned,
  isLocalDate,
  minutesBetween,
  suggestStartTime,
  todayIn,
  zonedToInstant,
} from "@/modules/agenda/time";
import { Card } from "@/ui/card";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Novo atendimento" };

export default async function NovoAtendimentoPage({ searchParams }: PageProps<"/agenda/nova">) {
  const params = await searchParams;
  const ctx = await requireWorkspace();
  const { supabase, workspace } = ctx;
  const tz = workspace.timezone;

  const today = todayIn(tz);
  const day = typeof params.dia === "string" && isLocalDate(params.dia) ? params.dia : today;
  const patientParam = typeof params.paciente === "string" ? params.paciente : "";
  // "Repetir" com horário ocupado chega aqui com o atendimento de origem para copiar.
  const copyParam =
    typeof params.copiar === "string" && z.uuid().safeParse(params.copiar).success ? params.copiar : null;

  const [options, dayCounts, daySchedule, { data: dayRows }, { data: source }] = await Promise.all([
    loadFormOptions(ctx),
    loadDayCounts(ctx, day),
    loadDaySchedule(ctx, day).catch(() => undefined),
    supabase
      .from("appointments")
      .select("ends_at")
      .neq("status", "cancelled")
      .gte("starts_at", zonedToInstant(day, "00:00", tz).toISOString())
      .lt("starts_at", zonedToInstant(addDays(day, 1), "00:00", tz).toISOString()),
    copyParam
      ? supabase
          .from("appointments")
          .select(
            "patient_id, title, service_id, office_id, channel_id, modality, starts_at, ends_at, price_cents, notes, kind, package_id",
          )
          .eq("id", copyParam)
          .maybeSingle()
      : { data: null },
  ]);

  const time = suggestStartTime(
    (dayRows ?? []).map((r) => instantToZoned(r.ends_at, tz).time),
    { isToday: day === today, nowTime: instantToZoned(new Date(), tz).time },
  );

  const patientId = options.patients.some((p) => p.id === patientParam) ? patientParam : "";
  const last = (patientId && options.lastByPatient[patientId]) || options.lastAny;
  const pick = <T extends { id: string }>(list: T[], id: string | null | undefined) =>
    id && list.some((x) => x.id === id) ? id : list.length === 1 ? list[0]!.id : "";

  // Sem paciente escolhida, não chuta o serviço (atendimento avulso costuma ser outra coisa).
  const serviceId = patientId ? pick(options.services, last?.serviceId) : "";
  // Consultório: o último usado; senão a sala presencial de costume; senão o virtual.
  const officeId =
    pick(options.offices, last?.officeId) ||
    options.defaultInPersonOfficeId ||
    (options.offices.find((o) => o.virtual)?.id ?? "");
  const channelId = pick(options.channels, last?.channelId);
  const office = options.offices.find((o) => o.id === officeId);

  const initial: FormInitial = source
    ? {
        patientId:
          source.patient_id && options.patients.some((p) => p.id === source.patient_id) ? source.patient_id : "",
        title: source.title ?? "",
        serviceId: pick(options.services, source.service_id),
        officeId: pick(options.offices, source.office_id),
        channelId: pick(options.channels, source.channel_id),
        modality: source.modality,
        date: day,
        time: instantToZoned(source.starts_at, tz).time,
        durationMinutes: String(minutesBetween(source.starts_at, source.ends_at)),
        price: source.package_id ? "" : centsToInput(source.price_cents),
        notes: source.notes ?? "",
        kind: source.kind,
        packageId: source.package_id ?? undefined,
      }
    : {
        patientId,
        title: "",
        serviceId,
        officeId,
        channelId,
        modality: office?.virtual ? "online" : "in_person",
        date: day,
        time,
        durationMinutes: "",
        price: "",
        notes: "",
      };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Novo atendimento" back={{ href: `/agenda?dia=${day}`, label: "Agenda" }} />
      <KeyboardShortcuts keys={{ Escape: `/agenda?dia=${day}` }} />

      {options.services.length === 0 && (
        <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-strong">
          Dica: cadastre seus serviços em{" "}
          <Link href="/ajustes/servicos" className="font-semibold underline">
            Ajustes › Serviços
          </Link>{" "}
          para o valor e a duração virem preenchidos.
        </p>
      )}

      {source && params.conflito && (
        <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-strong">
          Na próxima semana esse horário já está ocupado. Ajuste o dia ou o horário e marque.
        </p>
      )}

      <Card>
        <AppointmentForm
          options={options}
          initial={initial}
          today={today}
          dayCounts={dayCounts}
          daySchedule={daySchedule}
        />
      </Card>
    </div>
  );
}
