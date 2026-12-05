/**
 * Regras da visão de calendário (mês): agrupar consultas por dia local e
 * contar as que ocupam a agenda. Funções puras.
 */
import type { AppointmentStatus } from "./status";
import { instantToZoned, type LocalDate } from "./time";

/** Agrupa por dia no fuso do espaço, mantendo a ordem recebida. */
export function groupByDay<T extends { starts_at: string }>(rows: readonly T[], timeZone: string): Map<LocalDate, T[]> {
  const byDay = new Map<LocalDate, T[]>();
  for (const r of rows) {
    const d = instantToZoned(r.starts_at, timeZone).date;
    const list = byDay.get(d);
    if (list) list.push(r);
    else byDay.set(d, [r]);
  }
  return byDay;
}

type CountedRow = { status: AppointmentStatus; kind?: "session" | "room_rental" };

/**
 * Ocupa a agenda da psicóloga: não cancelada e não é sublocação (a sala
 * sublocada fica com outra profissional; o horário dela continua livre).
 */
export function occupiesAgenda(r: CountedRow): boolean {
  return r.status !== "cancelled" && r.kind !== "room_rental";
}

/** Consultas que ocupam a agenda no dia (canceladas e sublocações não contam). */
export function activeCount(rows: ReadonlyArray<CountedRow> | undefined): number {
  return (rows ?? []).filter(occupiesAgenda).length;
}

export function atendimentosLabel(count: number): string {
  return `${count} ${count === 1 ? "atendimento" : "atendimentos"}`;
}
