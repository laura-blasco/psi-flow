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

/** Consultas que ocupam a agenda no dia (canceladas não contam). */
export function activeCount(rows: ReadonlyArray<{ status: AppointmentStatus }> | undefined): number {
  return (rows ?? []).filter((r) => r.status !== "cancelled").length;
}

/**
 * Intensidade do dia no calendário (0 a 3), relativa ao dia mais cheio do mês,
 * para enxergar de longe quais dias estão carregados.
 */
export function dayLoad(count: number, busiest: number): 0 | 1 | 2 | 3 {
  if (count <= 0 || busiest <= 0) return 0;
  const ratio = count / busiest;
  if (ratio > 2 / 3) return 3;
  if (ratio > 1 / 3) return 2;
  return 1;
}

export function consultasLabel(count: number): string {
  return `${count} ${count === 1 ? "consulta" : "consultas"}`;
}
