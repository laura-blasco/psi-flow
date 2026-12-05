import type { AppointmentStatus } from "./status";

type Row = {
  status: AppointmentStatus;
  net_cents: number | null;
  paid_at: string | null;
  expected_payment_on: string | null;
  /** Atendimento coberto por pacote: o dinheiro está no pacote, não aqui. */
  package_id?: string | null;
};

/**
 * Quanto falta receber: consultas não canceladas e não pagas, separadas em
 * "já deveria ter entrado" (previsão até hoje) e "nos próximos 30 dias".
 * Só realizadas com previsão vencida entram como atrasadas; agendadas contam
 * pela previsão. Faltas só contam se pagas, e aí já não estão pendentes.
 * Encontros de pacote não entram: o pacote é uma entrada só, cobrada à parte.
 */
export function toReceive(rows: ReadonlyArray<Row>, today: string, in30: string) {
  let overdue = 0;
  let overdueCount = 0;
  let upcoming = 0;
  for (const r of rows) {
    // Falta e cancelada não entram como "a receber" (regra do Financeiro).
    if (r.paid_at || r.package_id || r.status === "cancelled" || r.status === "no_show" || !r.expected_payment_on)
      continue;
    const net = r.net_cents ?? 0;
    if (r.expected_payment_on <= today && r.status === "done") {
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
