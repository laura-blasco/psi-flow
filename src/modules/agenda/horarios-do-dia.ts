/**
 * Horários do dia na marcação: o que já está marcado e onde cabe o novo
 * atendimento, respeitando a duração e o que disputa o mesmo horário
 * (consulta disputa o tempo da psicóloga; sublocação disputa a sala).
 * Funções puras, em minutos do dia local (0 a 1440).
 */
import { competes, type BookingSpace } from "./recorrencia";
import { isLocalTime, type LocalDate, type LocalTime } from "./time";

/** Atendimento já marcado no dia, com início e fim em minutos locais. */
export type DayItem = {
  id: string;
  /** Minutos desde 00:00 (o que começou no dia anterior vem como 0). */
  start: number;
  /** Minutos desde 00:00 (o que termina no dia seguinte vem como 1440). */
  end: number;
  kind: "session" | "room_rental";
  officeId: string | null;
  /** Paciente, nome do avulso ou quem subloca. */
  label: string;
  office: string | null;
};

export type DaySchedule = {
  date: LocalDate;
  items: DayItem[];
  /** Agora, em minutos, quando o dia é hoje (horários que já passaram não são oferecidos). */
  nowMinutes: number | null;
};

export type TimelineEntry =
  | { type: "busy"; at: number; item: DayItem; competes: boolean }
  | { type: "free"; at: number; fits: boolean; freeMinutes: number; selected: boolean }
  | { type: "selection"; at: number; end: number; clashes: DayItem[] };

export type Selection = { start: number; end: number; clashes: DayItem[] };

const DAY = 24 * 60;

export function timeToMinutes(time: LocalTime): number {
  const [hh, mm] = time.split(":").map(Number) as [number, number];
  return hh * 60 + mm;
}

/** 570 → "09:30"; 1440 → "24:00". */
export function minutesToTime(minutes: number): LocalTime {
  const m = Math.max(0, Math.min(DAY, Math.round(minutes)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Horário do atendimento no dia local, cortando o que passa da meia-noite. */
export function clampToDay(
  day: LocalDate,
  start: { date: LocalDate; time: LocalTime },
  end: { date: LocalDate; time: LocalTime },
): { start: number; end: number } {
  const s = start.date < day ? 0 : timeToMinutes(start.time);
  const e = end.date > day ? DAY : timeToMinutes(end.time);
  return { start: s, end: Math.max(s, e) };
}

const overlaps = (aStart: number, aEnd: number, b: DayItem) => b.start < aEnd && b.end > aStart;

/** Atendimentos que batem com o horário escolhido (encostar não conta). */
export function selectionFor(
  items: readonly DayItem[],
  time: string,
  durationMinutes: number,
  space: BookingSpace,
  ignoreId?: string,
): Selection | null {
  if (!isLocalTime(time) || !Number.isFinite(durationMinutes) || durationMinutes <= 0) return null;
  const start = timeToMinutes(time);
  const end = Math.min(start + durationMinutes, DAY);
  const clashes = items.filter(
    (i) => i.id !== ignoreId && competes(space, { kind: i.kind, office_id: i.officeId }) && overlaps(start, end, i),
  );
  return { start, end, clashes };
}

const floorHour = (m: number) => Math.floor(m / 60) * 60;
const ceilHour = (m: number) => Math.ceil(m / 60) * 60;

/**
 * Linha do tempo do dia: atendimentos marcados e horários livres em blocos
 * de `step` minutos (padrão das 7h às 21h, alargando para caber o que já
 * existe e o horário escolhido). Um horário livre "cabe" quando a duração
 * inteira não bate com nada que disputa o mesmo espaço; os que não cabem
 * aparecem com quanto tempo há livre. Ao editar, o próprio atendimento sai
 * da lista (ele é o horário escolhido).
 */
export function buildDayTimeline(
  items: readonly DayItem[],
  opts: {
    durationMinutes: number;
    space: BookingSpace;
    selectedTime: string;
    ignoreId?: string;
    nowMinutes?: number | null;
    step?: number;
    dayStart?: number;
    dayEnd?: number;
  },
): { entries: TimelineEntry[]; selection: Selection | null } {
  const step = opts.step ?? 30;
  const duration = Number.isFinite(opts.durationMinutes) && opts.durationMinutes > 0 ? opts.durationMinutes : 50;
  const others = items.filter((i) => i.id !== opts.ignoreId).sort((a, b) => a.start - b.start || a.end - b.end);
  const competing = others.filter((i) => competes(opts.space, { kind: i.kind, office_id: i.officeId }));
  const selection = selectionFor(others, opts.selectedTime, duration, opts.space);

  let from = opts.dayStart ?? 7 * 60;
  let to = opts.dayEnd ?? 21 * 60;
  for (const i of others) {
    from = Math.min(from, floorHour(i.start));
    to = Math.max(to, ceilHour(i.end));
  }
  if (selection) {
    from = Math.min(from, floorHour(selection.start));
    to = Math.max(to, ceilHour(selection.end));
  }
  to = Math.min(to, DAY);

  const entries: TimelineEntry[] = others.map((item) => ({
    type: "busy",
    at: item.start,
    item,
    competes: competing.includes(item),
  }));

  let selectionShown = false;
  for (let t = from; t < to; t += step) {
    if (competing.some((i) => i.start <= t && i.end > t)) continue; // ocupado
    const isSelected = selection !== null && selection.start === t && selection.clashes.length === 0;
    if (typeof opts.nowMinutes === "number" && t < opts.nowMinutes && !isSelected) continue; // já passou
    const nextBusy = competing.find((i) => i.start > t)?.start ?? DAY;
    const freeMinutes = Math.min(nextBusy, DAY) - t;
    entries.push({ type: "free", at: t, fits: freeMinutes >= duration, freeMinutes, selected: isSelected });
    if (isSelected) selectionShown = true;
  }
  if (selection && !selectionShown) {
    entries.push({ type: "selection", at: selection.start, end: selection.end, clashes: selection.clashes });
  }

  // Mesma hora: o marcado primeiro, depois o escolhido, depois o livre.
  const order = { busy: 0, selection: 1, free: 2 } as const;
  entries.sort((a, b) => a.at - b.at || order[a.type] - order[b.type]);
  return { entries, selection };
}

/** "50 min" / "1h" / "1h30". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}
