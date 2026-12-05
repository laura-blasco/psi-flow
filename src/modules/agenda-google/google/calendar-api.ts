import type { BusyBlock, CalendarEventBody } from "../types";
import type { Fetch } from "./oauth";

/**
 * Chamadas à API do Google Agenda (v3), com fetch puro e tempo limite.
 * Erros carregam só o status HTTP e o motivo do Google, nunca o corpo enviado.
 */
const API = "https://www.googleapis.com/calendar/v3";
const TIMEOUT_MS = 10_000;

export class GoogleApiError extends Error {
  constructor(
    readonly status: number,
    readonly reason: string,
  ) {
    super(`Google Calendar: ${status} ${reason}`);
    this.name = "GoogleApiError";
  }

  /** Código curto para guardar no banco. */
  get code(): string {
    return `http_${this.status}`;
  }
}

async function call<T>(
  fetchImpl: Fetch,
  accessToken: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<T | null> {
  const response = await fetchImpl(`${API}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${accessToken}`,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (response.status === 204) return null;
  const data = (await response.json().catch(() => null)) as
    (T & { error?: { errors?: { reason?: string }[]; status?: string } }) | null;
  if (!response.ok) {
    const reason = data?.error?.errors?.[0]?.reason ?? data?.error?.status ?? "unknown";
    throw new GoogleApiError(response.status, String(reason).slice(0, 40));
  }
  return data;
}

export function googleCalendarApi(accessToken: string, fetchImpl: Fetch = fetch) {
  return {
    /** Cria a agenda secundária "Sincro" e devolve o id dela. */
    async createCalendar(summary: string, timeZone: string): Promise<string> {
      const data = await call<{ id: string }>(fetchImpl, accessToken, "POST", "/calendars", {
        summary,
        description:
          "Atendimentos marcados no Sincro. Gerenciada pelo Sincro: mudanças feitas aqui podem ser substituídas.",
        timeZone,
      });
      if (!data?.id) throw new GoogleApiError(502, "no_calendar_id");
      return data.id;
    },

    async deleteCalendar(calendarId: string): Promise<void> {
      await call(fetchImpl, accessToken, "DELETE", `/calendars/${encodeURIComponent(calendarId)}`);
    },

    /** Cria o evento com id escolhido por nós (idempotente). 409 = já existe. */
    async insertEvent(calendarId: string, event: CalendarEventBody & { id: string }): Promise<{ etag: string | null }> {
      const data = await call<{ etag?: string }>(
        fetchImpl,
        accessToken,
        "POST",
        `/calendars/${encodeURIComponent(calendarId)}/events?sendUpdates=none`,
        event,
      );
      return { etag: data?.etag ?? null };
    },

    /** Substitui o evento inteiro: o que a pessoa mudou no Google volta ao que está no Sincro. */
    async updateEvent(calendarId: string, eventId: string, event: CalendarEventBody): Promise<{ etag: string | null }> {
      const data = await call<{ etag?: string }>(
        fetchImpl,
        accessToken,
        "PUT",
        `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`,
        { ...event, status: "confirmed" },
      );
      return { etag: data?.etag ?? null };
    },

    async deleteEvent(calendarId: string, eventId: string): Promise<void> {
      await call(
        fetchImpl,
        accessToken,
        "DELETE",
        `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`,
      );
    },

    /** Horários ocupados da agenda principal. Sem títulos nem detalhes. */
    async freeBusy(timeMin: Date, timeMax: Date): Promise<BusyBlock[]> {
      const data = await call<{
        calendars?: Record<string, { busy?: { start: string; end: string }[]; errors?: unknown[] }>;
      }>(fetchImpl, accessToken, "POST", "/freeBusy", {
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        items: [{ id: "primary" }],
      });
      const primary = data?.calendars?.primary;
      if (primary?.errors?.length) throw new GoogleApiError(502, "freebusy_error");
      return (primary?.busy ?? []).map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));
    },
  };
}

export type GoogleCalendarApi = ReturnType<typeof googleCalendarApi>;
