import type { AppointmentStatus } from "./status";

type Row = {
  status: AppointmentStatus;
  net_cents: number | null;
  paid_at: string | null;
  expected_payment_on: string | null;
};

/**
 * Quanto falta receber: consultas não canceladas e não pagas, separadas em
 * "já deveria ter entrado" (previsão até hoje) e "nos próximos 30 dias".
 * Agendadas no futuro contam pela previsão, mas só as realizadas ou faltas
 * já vencidas entram como atrasadas.
 */
export function toReceive(rows: ReadonlyArray<Row>, today: string, in30: string) {
  let overdue = 0;
  let overdueCount = 0;
  let upcoming = 0;
  for (const r of rows) {
    if (r.paid_at || r.status === "cancelled" || !r.expected_payment_on) continue;
    const net = r.net_cents ?? 0;
    if (r.expected_payment_on <= today && r.status !== "scheduled") {
      overdue += net;
      overdueCount += 1;
    } else if (r.expected_payment_on <= in30) {
      upcoming += net;
    }
  }
  return { overdue, overdueCount, upcoming };
}

/** Primeiros passos: some quando os três estão feitos. */
export function firstStepsDone(counts: { offices: number; patients: number; appointments: number }) {
  return {
    // O consultório "Online" vem pronto; conta como feito quando há outro ou nenhum faz falta.
    offices: counts.offices > 1,
    patients: counts.patients > 0,
    appointments: counts.appointments > 0,
  };
}
