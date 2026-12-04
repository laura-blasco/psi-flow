/**
 * Datas da agenda no fuso do espaço de trabalho. O banco guarda instantes
 * (timestamptz); a tela trabalha com "dia" (AAAA-MM-DD) e "hora" (HH:MM)
 * locais. Funções puras, sem depender do fuso do servidor.
 */

export type LocalDate = string; // "2026-12-04"
export type LocalTime = string; // "09:30"

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isLocalDate(value: string): value is LocalDate {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

export function isLocalTime(value: string): value is LocalTime {
  return TIME_RE.test(value);
}

type Parts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function partsInZone(instant: Date, timeZone: string): Parts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const get = (type: string) => Number(fmt.formatToParts(instant).find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** Diferença (ms) entre o relógio local do fuso e o UTC naquele instante. */
function offsetMs(instant: Date, timeZone: string): number {
  const p = partsInZone(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Dia e hora locais no fuso → instante. Resolve horário de verão em duas passadas. */
export function zonedToInstant(date: LocalDate, time: LocalTime, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const [hh, mm] = time.split(":").map(Number) as [number, number];
  const naive = Date.UTC(y, m - 1, d, hh, mm);
  let guess = naive - offsetMs(new Date(naive), timeZone);
  guess = naive - offsetMs(new Date(guess), timeZone);
  return new Date(guess);
}

/** Instante → dia e hora locais no fuso. */
export function instantToZoned(instant: Date | string, timeZone: string): { date: LocalDate; time: LocalTime } {
  const p = partsInZone(typeof instant === "string" ? new Date(instant) : instant, timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` };
}

/** Soma dias a uma data local (sem fuso: aritmética de calendário). */
export function addDays(date: LocalDate, days: number): LocalDate {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Segunda-feira da semana da data. */
export function startOfWeek(date: LocalDate): LocalDate {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 = domingo
  return addDays(date, -((weekday + 6) % 7));
}

export function weekDays(date: LocalDate): LocalDate[] {
  const monday = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Intervalo [início, fim) da semana em instantes, para consultar o banco. */
export function weekRange(date: LocalDate, timeZone: string): { from: Date; to: Date } {
  const monday = startOfWeek(date);
  return {
    from: zonedToInstant(monday, "00:00", timeZone),
    to: zonedToInstant(addDays(monday, 7), "00:00", timeZone),
  };
}

export function todayIn(timeZone: string, now: Date = new Date()): LocalDate {
  return instantToZoned(now, timeZone).date;
}

/** Minutos entre dois instantes. */
export function minutesBetween(start: Date | string, end: Date | string): number {
  return Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60_000);
}

/** "09:00" + 50 → "09:50" (sem passar da meia-noite). */
export function addMinutesToTime(time: LocalTime, minutes: number): LocalTime {
  const [hh, mm] = time.split(":").map(Number) as [number, number];
  const total = Math.min(hh * 60 + mm + minutes, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Próximo horário sugerido para marcar no dia: logo depois da última consulta,
 * arredondado para cima em blocos de 30 minutos; se o dia estiver vazio, 08:00
 * (ou a próxima meia hora, se for hoje e já passou das 8).
 */
export function suggestStartTime(
  endsOfDay: LocalTime[],
  opts: { isToday: boolean; nowTime?: LocalTime; dayStart?: LocalTime } = { isToday: false },
): LocalTime {
  const dayStart = opts.dayStart ?? "08:00";
  const candidates = [dayStart, ...endsOfDay];
  if (opts.isToday && opts.nowTime) candidates.push(opts.nowTime);
  const latest = candidates.sort().at(-1) ?? dayStart;
  const [hh, mm] = latest.split(":").map(Number) as [number, number];
  const rounded = Math.ceil((hh * 60 + mm) / 30) * 30;
  if (rounded >= 24 * 60) return "23:30";
  return `${String(Math.floor(rounded / 60)).padStart(2, "0")}:${String(rounded % 60).padStart(2, "0")}`;
}

const WEEKDAY_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function weekdayShort(date: LocalDate): string {
  return WEEKDAY_SHORT[new Date(`${date}T12:00:00Z`).getUTCDay()] ?? "";
}

/** "2026-12-04" → "sex, 4 de dez" */
export function formatDayLabel(date: LocalDate): string {
  const [, m, d] = date.split("-").map(Number) as [number, number, number];
  return `${weekdayShort(date)}, ${d} de ${MONTHS[m - 1]}`;
}

/** Rótulo da semana: "30 nov – 6 dez". */
export function formatWeekLabel(date: LocalDate): string {
  const days = weekDays(date);
  const fmt = (x: LocalDate) => {
    const [, m, d] = x.split("-").map(Number) as [number, number, number];
    return `${d} ${MONTHS[m - 1]}`;
  };
  return `${fmt(days[0]!)} – ${fmt(days[6]!)}`;
}
