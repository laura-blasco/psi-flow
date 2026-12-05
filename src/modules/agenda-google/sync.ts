import "server-only";

import { siteUrl } from "@/lib/env";
import { DEFAULT_TIMEZONE } from "@/lib/format/date";

import {
  calendarContext,
  findConnection,
  getAccessToken,
  ReconnectNeeded,
  type CalendarContext,
  type ConnectionRow,
} from "./connections";
import { buildEventBody, externalEventId, shouldExistExternally } from "./event-content";
import { GoogleApiError, googleCalendarApi, type GoogleCalendarApi } from "./google/calendar-api";
import { normalizeBusy, retryDelayMinutes } from "./rules";
import type { AppointmentForCalendar, BusyBlock } from "./types";

/**
 * Envia ao Google os atendimentos pendentes de um espaço. Seguro para chamar
 * várias vezes (ids de evento determinísticos) e em segundo plano com after().
 * Nunca lança: falhas ficam registradas por código na fila e na conexão.
 */
export async function syncPendingCalendarEvents(workspaceId: string, opts: { limit?: number } = {}): Promise<void> {
  const ctx = calendarContext();
  if (!ctx) return;

  try {
    const [{ data: connections, error }, { data: workspace }] = await Promise.all([
      ctx.admin
        .from("calendar_connections")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("status", "active")
        .eq("push_enabled", true),
      ctx.admin.from("workspaces").select("timezone").eq("id", workspaceId).maybeSingle(),
    ]);
    if (error) throw new Error(`calendar_connections: ${error.code}`);

    const timeZone = workspace?.timezone || DEFAULT_TIMEZONE;
    for (const conn of connections ?? []) {
      await syncConnection(ctx, conn, timeZone, opts.limit ?? 50);
    }
  } catch (error) {
    console.error("[agenda-google] falha ao sincronizar", { kind: errorCode(error) });
  }
}

async function syncConnection(ctx: CalendarContext, conn: ConnectionRow, timeZone: string, limit: number) {
  try {
    const api = googleCalendarApi(await getAccessToken(ctx, conn), ctx.fetchImpl);
    const calendarId = await ensureCalendar(ctx, api, conn, timeZone);

    const { data: links, error } = await ctx.admin
      .from("appointment_calendar_events")
      .select("id, appointment_id, external_event_id, revision, attempts")
      .eq("workspace_id", conn.workspace_id)
      .eq("connection_id", conn.id)
      .eq("pending", true)
      .lte("next_attempt_at", new Date().toISOString())
      .order("next_attempt_at")
      .limit(limit);
    if (error) throw new Error(`appointment_calendar_events: ${error.code}`);
    if (!links?.length) return;

    const appointments = await loadAppointments(
      ctx,
      conn.workspace_id,
      links.map((l) => l.appointment_id).filter((id): id is string => Boolean(id)),
      conn.title_mode === "initials",
    );

    for (const link of links) {
      const appt = link.appointment_id ? (appointments.get(link.appointment_id) ?? null) : null;
      await pushOne(ctx, api, conn, calendarId, link, appt, timeZone);
    }

    await ctx.admin
      .from("calendar_connections")
      .update({ last_synced_at: new Date().toISOString(), last_error: null })
      .eq("id", conn.id)
      .eq("workspace_id", conn.workspace_id);
  } catch (error) {
    if (error instanceof ReconnectNeeded) return;
    if (error instanceof GoogleApiError && error.status === 404 && error.reason === "calendar_gone") return;
    await ctx.admin
      .from("calendar_connections")
      .update({ last_error: errorCode(error) })
      .eq("id", conn.id)
      .eq("workspace_id", conn.workspace_id);
  }
}

/** Garante a agenda "Sincro". Se for nova, todos os eventos são reenviados. */
async function ensureCalendar(
  ctx: CalendarContext,
  api: GoogleCalendarApi,
  conn: ConnectionRow,
  timeZone: string,
): Promise<string> {
  if (conn.external_calendar_id) return conn.external_calendar_id;

  const calendarId = await api.createCalendar("Sincro", timeZone);
  await ctx.admin
    .from("appointment_calendar_events")
    .update({ external_event_id: null, etag: null })
    .eq("workspace_id", conn.workspace_id)
    .eq("connection_id", conn.id);
  // O trigger do banco coloca os atendimentos de ontem em diante na fila.
  const { error } = await ctx.admin
    .from("calendar_connections")
    .update({ external_calendar_id: calendarId })
    .eq("id", conn.id)
    .eq("workspace_id", conn.workspace_id);
  if (error) throw new Error(`calendar_connections: ${error.code}`);
  return calendarId;
}

async function loadAppointments(
  ctx: CalendarContext,
  workspaceId: string,
  ids: string[],
  withPatientName: boolean,
): Promise<Map<string, AppointmentForCalendar>> {
  const map = new Map<string, AppointmentForCalendar>();
  if (!ids.length) return map;

  // Nome da paciente só é lido quando a pessoa escolheu mostrar iniciais.
  const { data, error } = withPatientName
    ? await ctx.admin
        .from("appointments")
        .select("id, starts_at, ends_at, status, modality, office:offices(name), patient:patients(full_name)")
        .eq("workspace_id", workspaceId)
        .in("id", ids)
    : await ctx.admin
        .from("appointments")
        .select("id, starts_at, ends_at, status, modality, office:offices(name)")
        .eq("workspace_id", workspaceId)
        .in("id", ids);
  if (error) throw new Error(`appointments: ${error.code}`);

  for (const row of data ?? []) {
    const patient = "patient" in row ? (row.patient as { full_name: string } | null) : null;
    map.set(row.id, {
      id: row.id,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      status: row.status,
      modality: row.modality,
      patientName: patient?.full_name ?? null,
      officeName: row.office?.name ?? null,
    });
  }
  return map;
}

type Link = {
  id: string;
  appointment_id: string | null;
  external_event_id: string | null;
  revision: number;
  attempts: number;
};

async function pushOne(
  ctx: CalendarContext,
  api: GoogleCalendarApi,
  conn: ConnectionRow,
  calendarId: string,
  link: Link,
  appt: AppointmentForCalendar | null,
  timeZone: string,
) {
  const table = () => ctx.admin.from("appointment_calendar_events");
  try {
    let externalId: string | null = null;
    let etag: string | null = null;

    if (shouldExistExternally(appt) && appt) {
      const body = buildEventBody(appt, { titleMode: conn.title_mode, timeZone, appUrl: siteUrl() });
      const eventId = link.external_event_id ?? externalEventId(link.id);
      try {
        ({ etag } = link.external_event_id
          ? await api.updateEvent(calendarId, eventId, body)
          : await api.insertEvent(calendarId, { ...body, id: eventId }));
      } catch (error) {
        if (!(error instanceof GoogleApiError)) throw error;
        if (error.status === 409) {
          // Já existe (envio repetido ou evento apagado antes): atualiza e restaura.
          ({ etag } = await api.updateEvent(calendarId, eventId, body));
        } else if (error.status === 404 && link.external_event_id) {
          ({ etag } = await api.insertEvent(calendarId, { ...body, id: eventId }));
        } else {
          throw error;
        }
      }
      externalId = eventId;
    } else if (link.external_event_id) {
      try {
        await api.deleteEvent(calendarId, link.external_event_id);
      } catch (error) {
        // 404/410: já não existe no Google; está tudo certo.
        if (!(error instanceof GoogleApiError) || (error.status !== 404 && error.status !== 410)) throw error;
      }
    }

    if (!link.appointment_id) {
      await table().delete().eq("id", link.id).eq("workspace_id", conn.workspace_id).eq("revision", link.revision);
      return;
    }
    await table()
      .update({ external_event_id: externalId, etag, synced_at: new Date().toISOString() })
      .eq("id", link.id)
      .eq("workspace_id", conn.workspace_id);
    // Só baixa "pendente" se o atendimento não mudou durante o envio.
    await table()
      .update({ pending: false, attempts: 0, last_error: null })
      .eq("id", link.id)
      .eq("workspace_id", conn.workspace_id)
      .eq("revision", link.revision);
  } catch (error) {
    if (error instanceof GoogleApiError && error.status === 404 && !link.external_event_id) {
      // A agenda "Sincro" foi apagada no Google: recria na próxima rodada.
      await ctx.admin
        .from("calendar_connections")
        .update({ external_calendar_id: null })
        .eq("id", conn.id)
        .eq("workspace_id", conn.workspace_id);
      throw new GoogleApiError(404, "calendar_gone");
    }
    const attempts = link.attempts + 1;
    await table()
      .update({
        attempts: Math.min(attempts, 32_000),
        last_error: errorCode(error),
        next_attempt_at: new Date(Date.now() + retryDelayMinutes(attempts) * 60_000).toISOString(),
      })
      .eq("id", link.id)
      .eq("workspace_id", conn.workspace_id);
  }
}

/**
 * Horários ocupados na agenda principal do Google da pessoa, para desenhar
 * na agenda do Sincro. Sem conexão, desligado ou com erro: lista vazia.
 */
export async function getBusyBlocks(workspaceId: string, userId: string, from: Date, to: Date): Promise<BusyBlock[]> {
  const ctx = calendarContext();
  if (!ctx) return [];
  try {
    const conn = await findConnection(ctx, workspaceId, userId);
    if (!conn || conn.status !== "active" || !conn.busy_enabled) return [];
    const api = googleCalendarApi(await getAccessToken(ctx, conn), ctx.fetchImpl);
    return normalizeBusy(await api.freeBusy(from, to), from, to);
  } catch (error) {
    if (!(error instanceof ReconnectNeeded)) {
      console.error("[agenda-google] falha ao ler horários ocupados", { kind: errorCode(error) });
    }
    return [];
  }
}

function errorCode(error: unknown): string {
  if (error instanceof GoogleApiError) return error.code;
  if (error instanceof Error && error.name === "TimeoutError") return "timeout";
  if (error instanceof Error && "code" in error && typeof error.code === "string") return error.code.slice(0, 60);
  return "unexpected";
}
