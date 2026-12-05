/**
 * Consultas recorrentes: datas da série, conferência de horários que batem e
 * o deslocamento de "esta e as próximas". Funções puras, sem fuso do servidor.
 */
import { addDays, formatDayLabel, weekdayShort, type LocalDate, type LocalTime } from "./time";

/** Teto de ocorrências criadas de uma vez (um ano semanal). */
export const MAX_OCCURRENCES = 52;

export type IntervalWeeks = 1 | 2;

export type RecurrenceEnd = { kind: "count"; count: number } | { kind: "until"; until: LocalDate };

export type Recurrence = { intervalWeeks: IntervalWeeks; end: RecurrenceEnd };

export const INTERVAL_LABEL: Record<number, string> = { 1: "semanal", 2: "quinzenal" };

/**
 * Datas da série a partir do primeiro dia (incluído). "Até" inclui a data
 * final. Nunca passa de MAX_OCCURRENCES.
 */
export function recurrenceDates(start: LocalDate, rule: Recurrence): LocalDate[] {
  const step = rule.intervalWeeks * 7;
  const limit = rule.end.kind === "count" ? Math.min(Math.max(rule.end.count, 1), MAX_OCCURRENCES) : MAX_OCCURRENCES;
  const until = rule.end.kind === "until" ? rule.end.until : null;
  const out: LocalDate[] = [];
  for (let d = start; out.length < limit; d = addDays(d, step)) {
    if (until && d > until) break;
    out.push(d);
  }
  return out;
}

/** "Toda terça às 14:00" / "A cada 2 semanas, terça às 14:00". */
export function describeRecurrence(start: LocalDate, time: LocalTime, intervalWeeks: number): string {
  const day = WEEKDAY_LONG[new Date(`${start}T12:00:00Z`).getUTCDay()] ?? weekdayShort(start);
  if (intervalWeeks === 1) return `${day === "sábado" || day === "domingo" ? "Todo" : "Toda"} ${day} às ${time}`;
  return `A cada ${intervalWeeks} semanas, ${day} às ${time}`;
}

/** Resumo para conferir antes de marcar: "10 atendimentos, até ter, 10 de fev". */
export function summarizeDates(dates: LocalDate[]): string {
  if (!dates.length) return "Nenhuma data no período.";
  const last = dates.at(-1)!;
  return `${dates.length} ${dates.length === 1 ? "atendimento" : "atendimentos"}, até ${formatDayLabel(last)}`;
}

const WEEKDAY_LONG = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** Dias entre duas datas locais (b - a). */
export function daysBetween(a: LocalDate, b: LocalDate): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

/**
 * "Esta e as próximas": cada ocorrência anda o mesmo número de dias que a
 * consulta editada andou, e todas ficam no novo horário.
 */
export function shiftDate(date: LocalDate, fromDate: LocalDate, toDate: LocalDate): LocalDate {
  return addDays(date, daysBetween(fromDate, toDate));
}

export type Slot = { start: Date; end: Date };
export type Busy = { id: string; starts_at: string; ends_at: string };

/**
 * Índices dos horários novos que batem com alguma consulta existente.
 * Encostar (uma termina às 15h, a outra começa às 15h) não conta.
 */
export function findClashes(slots: Slot[], existing: Busy[], ignoreIds: ReadonlySet<string> = new Set()): number[] {
  const busy = existing
    .filter((e) => !ignoreIds.has(e.id))
    .map((e) => ({ start: Date.parse(e.starts_at), end: Date.parse(e.ends_at) }));
  const out: number[] = [];
  slots.forEach((s, i) => {
    const start = s.start.getTime();
    const end = s.end.getTime();
    if (busy.some((b) => b.start < end && b.end > start)) out.push(i);
  });
  return out;
}

/** Onde a marcação acontece: o tipo (consulta ou sublocação) e a sala. */
export type BookingSpace = { kind: "session" | "room_rental"; office_id: string | null };

/**
 * Dois horários sobrepostos só batem se disputam a mesma coisa: duas consultas
 * disputam o tempo da psicóloga (em qualquer sala); sublocação disputa a sala
 * (bate com qualquer uso da mesma sala, mas não com consulta em outra sala ou online).
 */
export function competes(a: BookingSpace, b: BookingSpace): boolean {
  if (a.kind === "session" && b.kind === "session") return true;
  return a.office_id !== null && a.office_id === b.office_id;
}
