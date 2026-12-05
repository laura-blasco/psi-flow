import "server-only";

import type { requireWorkspace } from "@/lib/auth/current-workspace";

import { packageUsage, type MeetingStatus } from "@/modules/servicos/cobranca";

import type { FormOptions, PackageOption } from "./appointment-form";
import { groupByDay, occupiesAgenda } from "./calendario";
import { clampToDay, timeToMinutes, type DaySchedule } from "./horarios-do-dia";
import {
  addDays,
  addMonths,
  instantToZoned,
  startOfMonth,
  startOfWeek,
  todayIn,
  zonedToInstant,
  type LocalDate,
} from "./time";

type Ctx = Awaited<ReturnType<typeof requireWorkspace>>;

export const APPOINTMENT_COLUMNS =
  "id, series_id, kind, package_id, patient_id, title, service_id, office_id, channel_id, modality, starts_at, ends_at, status, price_cents, fee_cents, net_cents, expected_payment_on, paid_at, account_id, notes, patient:patients(full_name), service:services(name), office:offices(name), channel:channels(name), package:packages(name, sessions_total)" as const;

/** Cadastros ativos para os seletores da marcação + atalhos por paciente. */
export async function loadFormOptions({ supabase }: Ctx): Promise<FormOptions & { lastAny: LastUsed | null }> {
  const [patients, services, offices, channels, recent, packages] = await Promise.all([
    supabase.from("patients").select("id, full_name").is("archived_at", null).order("full_name"),
    supabase
      .from("services")
      .select("id, name, price_cents, duration_minutes, kind, pricing, package_sessions, office_id")
      .is("archived_at", null)
      .order("name"),
    supabase.from("offices").select("id, name, kind").is("archived_at", null).order("name"),
    supabase
      .from("channels")
      .select("id, name, fee_bps, fee_fixed_cents, payout_days")
      .is("archived_at", null)
      .order("name"),
    supabase
      .from("appointments")
      .select("patient_id, service_id, office_id, channel_id")
      .neq("status", "cancelled")
      .order("starts_at", { ascending: false })
      .limit(300),
    supabase
      .from("packages")
      .select("id, name, patient_id, title, service_id, kind, sessions_total, price_cents, appointments(status)")
      .is("cancelled_at", null)
      .order("sold_at", { ascending: false })
      .limit(300),
  ]);

  // Pacotes com encontros sobrando, para usar na marcação.
  const activePackages: PackageOption[] = [];
  for (const p of packages.data ?? []) {
    const usage = packageUsage(
      p.sessions_total,
      p.appointments.map((a) => a.status as MeetingStatus),
    );
    activePackages.push({
      id: p.id,
      name: p.name,
      patientId: p.patient_id,
      title: p.title,
      serviceId: p.service_id,
      kind: p.kind,
      total: usage.total,
      used: usage.used,
      priceCents: p.price_cents,
    });
  }

  const lastByPatient: FormOptions["lastByPatient"] = {};
  for (const r of recent.data ?? []) {
    if (r.patient_id && !lastByPatient[r.patient_id]) {
      lastByPatient[r.patient_id] = { serviceId: r.service_id, officeId: r.office_id, channelId: r.channel_id };
    }
  }
  const first = recent.data?.[0];
  const activeOffices = offices.data ?? [];
  const inPerson = activeOffices.filter((o) => o.kind !== "virtual");
  const lastInPerson = (recent.data ?? []).find((r) => inPerson.some((o) => o.id === r.office_id))?.office_id;
  const defaultInPersonOfficeId = lastInPerson ?? (inPerson.length === 1 ? inPerson[0]!.id : null);

  return {
    patients: (patients.data ?? []).map((p) => ({ id: p.id, name: p.full_name })),
    services: (services.data ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      priceCents: s.price_cents,
      durationMinutes: s.duration_minutes,
      kind: s.kind,
      pricing: s.pricing,
      packageSessions: s.package_sessions,
      officeId: s.office_id,
    })),
    packages: activePackages,
    defaultInPersonOfficeId,
    offices: activeOffices.map((o) => ({ id: o.id, name: o.name, virtual: o.kind === "virtual" })),
    channels: (channels.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      feeBps: c.fee_bps,
      feeFixedCents: c.fee_fixed_cents,
      payoutDays: c.payout_days,
    })),
    lastByPatient,
    lastAny: first ? { serviceId: first.service_id, officeId: first.office_id, channelId: first.channel_id } : null,
  };
}

export type LastUsed = { serviceId: string | null; officeId: string | null; channelId: string | null };

/**
 * Atendimentos que ocupam a agenda por dia (fuso do espaço), para o calendário
 * da marcação: do mês da data até `months` meses depois.
 */
export async function loadDayCounts(
  { supabase, workspace }: Ctx,
  day: LocalDate,
  months = 4,
): Promise<Record<LocalDate, number>> {
  const tz = workspace.timezone;
  const from = zonedToInstant(startOfWeek(startOfMonth(day)), "00:00", tz);
  const to = zonedToInstant(addMonths(startOfMonth(day), months), "00:00", tz);
  const { data } = await supabase
    .from("appointments")
    .select("starts_at, status, kind")
    .neq("status", "cancelled")
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString())
    .limit(2000);
  const counts: Record<LocalDate, number> = {};
  for (const [d, rows] of groupByDay((data ?? []).filter(occupiesAgenda), tz)) counts[d] = rows.length;
  return counts;
}

/**
 * Atendimentos (não cancelados) do dia, para a linha do tempo da marcação:
 * horário, quem, consultório e o que disputa (consulta ou sublocação).
 */
export async function loadDaySchedule({ supabase, workspace }: Ctx, day: LocalDate): Promise<DaySchedule> {
  const tz = workspace.timezone;
  const from = zonedToInstant(day, "00:00", tz);
  const to = zonedToInstant(addDays(day, 1), "00:00", tz);
  const { data, error } = await supabase
    .from("appointments")
    .select("id, starts_at, ends_at, kind, office_id, title, patient:patients(full_name), office:offices(name)")
    .eq("workspace_id", workspace.id)
    .neq("status", "cancelled")
    .lt("starts_at", to.toISOString())
    .gt("ends_at", from.toISOString())
    .order("starts_at")
    .limit(200);
  if (error) throw new Error("Não foi possível carregar os horários do dia.");
  const now = new Date();
  return {
    date: day,
    nowMinutes: todayIn(tz, now) === day ? timeToMinutes(instantToZoned(now, tz).time) : null,
    items: (data ?? []).map((r) => ({
      id: r.id,
      ...clampToDay(day, instantToZoned(r.starts_at, tz), instantToZoned(r.ends_at, tz)),
      kind: r.kind,
      officeId: r.office_id,
      label: r.patient?.full_name ?? r.title ?? "Atendimento",
      office: r.office?.name ?? null,
    })),
  };
}
