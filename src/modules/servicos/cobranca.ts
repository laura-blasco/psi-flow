import { cents, formatBRL, type Cents } from "@/lib/format/money";

/**
 * Como cada serviço vira valor numa consulta. Funções puras, sem banco.
 *
 * - "por sessão": o valor do serviço, como sempre foi.
 * - "por hora": valor da hora × duração, arredondado ao centavo (metade para cima).
 * - "pacote": a consulta não tem valor próprio. O dinheiro está no pacote
 *   contratado (uma entrada só), e o banco exige valor zero na consulta, para
 *   nunca contar duas vezes.
 *
 * "Sublocação de sala" é o tipo do serviço, independente da cobrança: pode ser
 * por hora (o mais comum), por período (por sessão) ou em pacote de turnos.
 */

export type ServiceKind = "session" | "room_rental";
export type ServicePricing = "per_session" | "per_hour" | "package";

export const KIND_LABEL: Record<ServiceKind, string> = {
  session: "Atendimento",
  room_rental: "Sublocação de sala",
};

export const PRICING_LABEL: Record<ServicePricing, string> = {
  per_session: "Por sessão",
  per_hour: "Por hora",
  package: "Pacote",
};

/** Rótulo do campo de valor no cadastro. */
export const PRICE_FIELD_LABEL: Record<ServicePricing, string> = {
  per_session: "Valor (R$)",
  per_hour: "Valor da hora (R$)",
  package: "Valor do pacote (R$)",
};

export type PricedService = { pricing: ServicePricing; priceCents: number; packageSessions?: number | null };

/** Valor da hora × minutos / 60, arredondado ao centavo. */
export function hourlyPrice(hourCents: number, minutes: number): Cents {
  if (minutes <= 0) return cents(0);
  return cents(Math.round((hourCents * minutes) / 60));
}

/** Valor sugerido para uma consulta deste serviço com esta duração. */
export function suggestedPrice(service: PricedService, minutes: number): Cents {
  switch (service.pricing) {
    case "per_hour":
      return hourlyPrice(service.priceCents, minutes);
    case "package":
      return cents(0);
    default:
      return cents(service.priceCents);
  }
}

/** Valor médio de cada encontro do pacote (só para mostrar). */
export function pricePerMeeting(totalCents: number, meetings: number): Cents {
  return cents(meetings > 0 ? Math.round(totalCents / meetings) : 0);
}

/** "R$ 200,00 · 50 min", "R$ 180,00/hora", "R$ 600,00 · 4 encontros". */
export function describeService(
  s: PricedService & { durationMinutes: number },
): string {
  const value = formatBRL(cents(s.priceCents));
  if (s.pricing === "per_hour") return `${value}/hora`;
  if (s.pricing === "package") return `${value} · ${s.packageSessions ?? 0} encontros`;
  return `${value} · ${s.durationMinutes} min`;
}

// ------------------------------------------------------------------- pacotes

export type MeetingStatus = "scheduled" | "done" | "no_show" | "cancelled";

/** Cancelada devolve o encontro; agendada, realizada e falta consomem. */
export function usesMeeting(status: MeetingStatus): boolean {
  return status !== "cancelled";
}

export type PackageUsage = {
  total: number;
  /** Marcados (agendados, realizados e faltas). */
  used: number;
  /** Já aconteceram (realizados e faltas). */
  happened: number;
  remaining: number;
};

export function packageUsage(total: number, statuses: readonly MeetingStatus[]): PackageUsage {
  const used = statuses.filter(usesMeeting).length;
  const happened = statuses.filter((s) => s === "done" || s === "no_show").length;
  return { total, used, happened, remaining: Math.max(0, total - used) };
}

/** "2 de 4 usados", "4 de 4 usados". */
export function describeUsage(u: Pick<PackageUsage, "used" | "total">): string {
  return `${u.used} de ${u.total} ${u.total === 1 ? "usado" : "usados"}`;
}
