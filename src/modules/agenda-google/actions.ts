"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { dbErrorState, NOT_FOUND_STATE, saved } from "@/lib/forms/action-result";
import { formDataToObject, toFieldErrors, type FormState } from "@/lib/forms/form-state";

import { calendarContext, findConnection, getAccessToken, revealRefreshToken } from "./connections";
import { googleCalendarApi } from "./google/calendar-api";
import { revokeToken } from "./google/oauth";
import { calendarPreferencesSchema, disconnectSchema } from "./schemas";
import { syncPendingCalendarEvents } from "./sync";

const PAGE = "/ajustes/agenda-google";

export async function saveCalendarPreferences(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = calendarPreferencesSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { user, workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("calendar_connections")
    .update({
      title_mode: parsed.data.titleMode,
      push_enabled: parsed.data.pushEnabled,
      busy_enabled: parsed.data.busyEnabled,
    })
    .eq("workspace_id", workspace.id)
    .eq("user_id", user.id)
    .eq("provider", "google")
    .select("id");
  if (error) return dbErrorState(error, "saveCalendarPreferences");
  if (!data.length) return NOT_FOUND_STATE;

  after(() => syncPendingCalendarEvents(workspace.id));
  revalidatePath(PAGE);
  return saved("Preferências salvas.");
}

export async function disconnectGoogleCalendar(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = disconnectSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;

  const { user, workspace, supabase } = await requireWorkspace();
  const ctx = calendarContext();

  // No Google (melhor esforço): apagar a agenda "Sincro", se pedido, e revogar o acesso.
  if (ctx) {
    const conn = await findConnection(ctx, workspace.id, user.id).catch(() => null);
    if (conn) {
      if (parsed.data.deleteCalendar && conn.external_calendar_id && conn.status === "active") {
        try {
          await googleCalendarApi(await getAccessToken(ctx, conn), ctx.fetchImpl).deleteCalendar(
            conn.external_calendar_id,
          );
        } catch {
          console.error("[agenda-google] não foi possível apagar a agenda Sincro");
        }
      }
      const refreshToken = revealRefreshToken(ctx, conn);
      if (refreshToken) await revokeToken(refreshToken, ctx.fetchImpl);
    }
  }

  // No Sincro: apaga a conexão e os vínculos (cascata). RLS garante que é a própria.
  const { error } = await supabase
    .from("calendar_connections")
    .delete()
    .eq("workspace_id", workspace.id)
    .eq("user_id", user.id)
    .eq("provider", "google");
  if (error) return dbErrorState(error, "disconnectGoogleCalendar");

  revalidatePath(PAGE);
  return saved("Google Agenda desconectado. O Sincro não tem mais acesso à sua conta.");
}
