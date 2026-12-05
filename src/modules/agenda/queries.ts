import "server-only";

import type { requireWorkspace } from "@/lib/auth/current-workspace";

import type { FormOptions } from "./appointment-form";

type Ctx = Awaited<ReturnType<typeof requireWorkspace>>;

export const APPOINTMENT_COLUMNS =
  "id, series_id, patient_id, title, service_id, office_id, channel_id, modality, starts_at, ends_at, status, price_cents, fee_cents, net_cents, expected_payment_on, paid_at, notes, patient:patients(full_name), service:services(name), office:offices(name), channel:channels(name)" as const;

/** Cadastros ativos para os seletores da marcação + atalhos por paciente. */
export async function loadFormOptions({ supabase }: Ctx): Promise<FormOptions & { lastAny: LastUsed | null }> {
  const [patients, services, offices, channels, recent] = await Promise.all([
    supabase.from("patients").select("id, full_name").is("archived_at", null).order("full_name"),
    supabase.from("services").select("id, name, price_cents, duration_minutes").is("archived_at", null).order("name"),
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
  ]);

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
    })),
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
