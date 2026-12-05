import "server-only";

import { randomUUID } from "node:crypto";

import { calendarEnv, type CalendarEnv } from "@/lib/env-server";
import { decryptSecret, encryptSecret } from "@/lib/security/token-crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Tables } from "@/lib/supabase/database.types";

import { GOOGLE_SCOPES, GoogleOAuthError, refreshAccessToken, type Fetch, type GoogleTokens } from "./google/oauth";

/**
 * Acesso às conexões com a chave secreta (ignora RLS): é o único jeito de ler
 * os tokens, que o cliente nunca alcança. Toda consulta aqui filtra por
 * workspace_id e, quando cabe, user_id. Nada de paciente passa por este arquivo.
 */
export type CalendarContext = {
  env: CalendarEnv;
  admin: ReturnType<typeof createSupabaseAdminClient>;
  fetchImpl: Fetch;
};

export type ConnectionRow = Tables<"calendar_connections">;

export function calendarContext(): CalendarContext | null {
  const result = calendarEnv();
  if (!result.ok) return null;
  return { env: result.env, admin: createSupabaseAdminClient(result.env.supabaseSecretKey), fetchImpl: fetch };
}

const refreshContext = (id: string) => `calendar:${id}:refresh`;
const accessContext = (id: string) => `calendar:${id}:access`;

/** A conexão precisa ser refeita pela pessoa (acesso revogado ou expirado no Google). */
export class ReconnectNeeded extends Error {
  constructor() {
    super("Conexão com a agenda precisa ser refeita.");
    this.name = "ReconnectNeeded";
  }
}

export async function findConnection(
  ctx: CalendarContext,
  workspaceId: string,
  userId: string,
): Promise<ConnectionRow | null> {
  const { data, error } = await ctx.admin
    .from("calendar_connections")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .eq("provider", "google")
    .maybeSingle();
  if (error) throw new Error(`calendar_connections: ${error.code}`);
  return data;
}

/** Grava (ou refaz) a conexão depois do retorno do Google. */
export async function saveGoogleConnection(
  ctx: CalendarContext,
  params: { workspaceId: string; userId: string; tokens: GoogleTokens; email: string | null },
): Promise<void> {
  const existing = await findConnection(ctx, params.workspaceId, params.userId);
  const id = existing?.id ?? randomUUID();
  const key = ctx.env.tokenKey;

  const refreshToken =
    params.tokens.refreshToken ??
    (existing ? decryptSecret(existing.refresh_token_encrypted, key, refreshContext(id)) : null);
  if (!refreshToken) throw new GoogleOAuthError("no_refresh_token", 400);

  // Outra conta Google: a agenda "Sincro" antiga não é desta conta.
  const accountChanged = Boolean(existing && existing.account_email !== params.email);

  const { error } = await ctx.admin.from("calendar_connections").upsert(
    {
      id,
      workspace_id: params.workspaceId,
      user_id: params.userId,
      provider: "google",
      account_email: params.email,
      status: "active",
      granted_scopes: params.tokens.scopes,
      busy_enabled: params.tokens.scopes.includes(GOOGLE_SCOPES.freeBusy) && (existing?.busy_enabled ?? true),
      refresh_token_encrypted: encryptSecret(refreshToken, key, refreshContext(id)),
      access_token_encrypted: encryptSecret(params.tokens.accessToken, key, accessContext(id)),
      access_token_expires_at: params.tokens.expiresAt.toISOString(),
      last_error: null,
      ...(accountChanged ? { external_calendar_id: null } : {}),
    },
    { onConflict: "workspace_id,user_id,provider" },
  );
  if (error) throw new Error(`calendar_connections: ${error.code}`);

  if (accountChanged) {
    const { error: linkError } = await ctx.admin
      .from("appointment_calendar_events")
      .update({ external_event_id: null, etag: null })
      .eq("workspace_id", params.workspaceId)
      .eq("connection_id", id);
    if (linkError) throw new Error(`appointment_calendar_events: ${linkError.code}`);
  }
}

/** Token de acesso válido, renovando com o refresh token quando preciso. */
export async function getAccessToken(ctx: CalendarContext, conn: ConnectionRow, now = new Date()): Promise<string> {
  const key = ctx.env.tokenKey;
  const expiresAt = conn.access_token_expires_at ? new Date(conn.access_token_expires_at).getTime() : 0;
  if (conn.access_token_encrypted && expiresAt - now.getTime() > 60_000) {
    return decryptSecret(conn.access_token_encrypted, key, accessContext(conn.id));
  }

  let tokens: GoogleTokens;
  try {
    tokens = await refreshAccessToken(
      {
        clientId: ctx.env.googleClientId,
        clientSecret: ctx.env.googleClientSecret,
        refreshToken: decryptSecret(conn.refresh_token_encrypted, key, refreshContext(conn.id)),
      },
      ctx.fetchImpl,
      now,
    );
  } catch (error) {
    if (error instanceof GoogleOAuthError && (error.code === "invalid_grant" || error.code === "unauthorized_client")) {
      await ctx.admin
        .from("calendar_connections")
        .update({ status: "needs_reconnect", last_error: error.code, access_token_encrypted: null })
        .eq("id", conn.id)
        .eq("workspace_id", conn.workspace_id);
      throw new ReconnectNeeded();
    }
    throw error;
  }

  const { error } = await ctx.admin
    .from("calendar_connections")
    .update({
      access_token_encrypted: encryptSecret(tokens.accessToken, key, accessContext(conn.id)),
      access_token_expires_at: tokens.expiresAt.toISOString(),
      ...(tokens.refreshToken
        ? { refresh_token_encrypted: encryptSecret(tokens.refreshToken, key, refreshContext(conn.id)) }
        : {}),
    })
    .eq("id", conn.id)
    .eq("workspace_id", conn.workspace_id);
  if (error) console.error("[agenda-google] falha ao guardar token renovado", { code: error.code });
  return tokens.accessToken;
}

/** Refresh token em claro, só para revogar no Google ao desconectar. */
export function revealRefreshToken(ctx: CalendarContext, conn: ConnectionRow): string | null {
  try {
    return decryptSecret(conn.refresh_token_encrypted, ctx.env.tokenKey, refreshContext(conn.id));
  } catch {
    return null;
  }
}
