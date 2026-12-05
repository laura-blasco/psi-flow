import type { AppointmentForCalendar, CalendarEventBody, TitleMode } from "./types";

/**
 * O que vai para a agenda externa. Privacidade primeiro (LGPD, dado de saúde):
 *   - por padrão o título é só "Atendimento" (ou "Atendimento online");
 *   - com "iniciais", acrescenta "J. P."; nome completo nunca sai do Sincro;
 *   - o título livre de consulta avulsa também não sai (pode conter um nome);
 *   - o evento é marcado como privado, para quem tem acesso à agenda ver só "ocupado".
 */
const CONNECTORS = new Set(["da", "das", "de", "do", "dos", "e", "di", "du", "van", "von"]);

export function initials(fullName: string): string {
  const words = fullName
    .trim()
    .split(/\s+/)
    .filter((w) => w && !CONNECTORS.has(w.toLocaleLowerCase("pt-BR")));
  const letters = [words[0], words.length > 1 ? words[words.length - 1] : undefined]
    .map((w) => w?.match(/\p{L}/u)?.[0])
    .filter((l): l is string => Boolean(l))
    .map((l) => `${l.toLocaleUpperCase("pt-BR")}.`);
  return letters.join(" ");
}

export function eventSummary(appt: AppointmentForCalendar, titleMode: TitleMode): string {
  const base = appt.modality === "online" ? "Atendimento online" : "Atendimento";
  if (titleMode === "initials" && appt.patientName) {
    const ini = initials(appt.patientName);
    if (ini) return `${base} · ${ini}`;
  }
  return base;
}

export function buildEventBody(
  appt: AppointmentForCalendar,
  opts: { titleMode: TitleMode; timeZone: string; appUrl: string },
): CalendarEventBody {
  return {
    summary: eventSummary(appt, opts.titleMode),
    description: `Marcado no Sincro. Detalhes em ${opts.appUrl}/agenda`,
    ...(appt.modality === "in_person" && appt.officeName ? { location: appt.officeName } : {}),
    start: { dateTime: new Date(appt.startsAt).toISOString(), timeZone: opts.timeZone },
    end: { dateTime: new Date(appt.endsAt).toISOString(), timeZone: opts.timeZone },
    visibility: "private",
    transparency: "opaque",
    reminders: { useDefault: true },
    extendedProperties: { private: { sincro: "1" } },
  };
}

/**
 * Id do evento escolhido pelo Sincro: torna a criação idempotente (repetir
 * não duplica). O Google aceita letras a–v e dígitos (base32hex), 5 a 1024.
 */
export function externalEventId(linkId: string): string {
  return `sincro${linkId.replace(/-/g, "").toLowerCase()}`;
}

/** Cancelado some da agenda externa; realizado e falta continuam lá. */
export function shouldExistExternally(appt: Pick<AppointmentForCalendar, "status"> | null): boolean {
  return appt !== null && appt.status !== "cancelled";
}
