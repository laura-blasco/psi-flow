import type { Database } from "@/lib/supabase/database.types";

export type AppointmentStatus = Database["public"]["Enums"]["appointment_status"];
export type AppointmentModality = Database["public"]["Enums"]["appointment_modality"];

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  scheduled: "Agendada",
  done: "Realizada",
  no_show: "Falta",
  cancelled: "Cancelada",
};

export const MODALITY_LABEL: Record<AppointmentModality, string> = {
  in_person: "Presencial",
  online: "Online",
};

/** Consulta que ainda conta como receita prevista (falta pode ser cobrada; cancelada não). */
export function countsAsRevenue(status: AppointmentStatus): boolean {
  return status !== "cancelled";
}

/** Resumo da semana mostrado no topo da agenda. */
export function weekSummary(
  rows: ReadonlyArray<{
    status: AppointmentStatus;
    price_cents: number;
    net_cents: number | null;
    paid_at: string | null;
  }>,
) {
  let count = 0;
  let net = 0;
  let received = 0;
  for (const r of rows) {
    if (!countsAsRevenue(r.status)) continue;
    count += 1;
    net += r.net_cents ?? 0;
    if (r.paid_at) received += r.net_cents ?? 0;
  }
  return { count, net, received };
}
