export const DEFAULT_TIMEZONE = "America/Sao_Paulo";

/** "2026-12-04T16:49:07Z" no fuso do espaço → "04/12/2026, 13:49". */
export function formatDateTime(iso: string, timeZone: string = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
