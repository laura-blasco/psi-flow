import { createHash, randomBytes } from "node:crypto";

/**
 * OAuth 2.0 do Google (fluxo de servidor web, com PKCE e state).
 * Escopos mínimos:
 *   - calendar.app.created: criar a agenda "Sincro" e mexer SÓ nos eventos dela.
 *     O Sincro não consegue ler nem alterar as outras agendas da pessoa.
 *   - calendar.freebusy: saber os horários ocupados, sem títulos nem detalhes.
 *   - openid + email: mostrar qual conta está conectada.
 */
export const GOOGLE_SCOPES = {
  appCalendar: "https://www.googleapis.com/auth/calendar.app.created",
  freeBusy: "https://www.googleapis.com/auth/calendar.freebusy",
  email: "email",
  openid: "openid",
} as const;

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const TIMEOUT_MS = 10_000;

export type Fetch = typeof fetch;

export function base64url(buffer: Buffer): string {
  return buffer.toString("base64url");
}

export function createPkce(): { verifier: string; challenge: string } {
  const verifier = base64url(randomBytes(48));
  return { verifier, challenge: pkceChallenge(verifier) };
}

export function pkceChallenge(verifier: string): string {
  return base64url(createHash("sha256").update(verifier).digest());
}

export function createState(): string {
  return base64url(randomBytes(32));
}

export function buildAuthorizationUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  loginHint?: string | null;
}): string {
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    response_type: "code",
    scope: [GOOGLE_SCOPES.openid, GOOGLE_SCOPES.email, GOOGLE_SCOPES.appCalendar, GOOGLE_SCOPES.freeBusy].join(" "),
    // offline + consent: garante o refresh token para enviar eventos depois.
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "false",
    state: params.state,
    code_challenge: params.codeChallenge,
    code_challenge_method: "S256",
    ...(params.loginHint ? { login_hint: params.loginHint } : {}),
  }).toString();
  return url.toString();
}

export type GoogleTokens = {
  accessToken: string;
  expiresAt: Date;
  refreshToken: string | null;
  scopes: string[];
  idToken: string | null;
};

/** Erro de OAuth com só o código do Google (ex.: invalid_grant), sem dados. */
export class GoogleOAuthError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(`Google OAuth: ${code}`);
    this.name = "GoogleOAuthError";
  }
}

type TokenResponse = {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
  error?: string;
};

async function postToken(body: Record<string, string>, fetchImpl: Fetch, now: Date): Promise<GoogleTokens> {
  const response = await fetchImpl(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as TokenResponse;
  if (!response.ok || !data.access_token) {
    throw new GoogleOAuthError(
      typeof data.error === "string" ? data.error.slice(0, 40) : "token_error",
      response.status,
    );
  }
  return {
    accessToken: data.access_token,
    expiresAt: new Date(now.getTime() + (data.expires_in ?? 3600) * 1000),
    refreshToken: data.refresh_token ?? null,
    scopes: parseScopes(data.scope),
    idToken: data.id_token ?? null,
  };
}

export function exchangeCode(
  params: { clientId: string; clientSecret: string; redirectUri: string; code: string; codeVerifier: string },
  fetchImpl: Fetch = fetch,
  now = new Date(),
): Promise<GoogleTokens> {
  return postToken(
    {
      grant_type: "authorization_code",
      client_id: params.clientId,
      client_secret: params.clientSecret,
      redirect_uri: params.redirectUri,
      code: params.code,
      code_verifier: params.codeVerifier,
    },
    fetchImpl,
    now,
  );
}

export function refreshAccessToken(
  params: { clientId: string; clientSecret: string; refreshToken: string },
  fetchImpl: Fetch = fetch,
  now = new Date(),
): Promise<GoogleTokens> {
  return postToken(
    {
      grant_type: "refresh_token",
      client_id: params.clientId,
      client_secret: params.clientSecret,
      refresh_token: params.refreshToken,
    },
    fetchImpl,
    now,
  );
}

/** Revoga o acesso no Google. Melhor esforço: falha aqui não impede desconectar. */
export async function revokeToken(token: string, fetchImpl: Fetch = fetch): Promise<boolean> {
  try {
    const response = await fetchImpl(REVOKE_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function parseScopes(scope: string | undefined): string[] {
  return (scope ?? "").split(/\s+/).filter(Boolean);
}

/**
 * E-mail do id_token. Recebido direto do Google por HTTPS no mesmo pedido,
 * então dispensa verificar a assinatura (orientação do próprio Google).
 */
export function emailFromIdToken(idToken: string | null): string | null {
  const payload = idToken?.split(".")[1];
  if (!payload) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { email?: unknown };
    return typeof data.email === "string" && data.email.length <= 254 ? data.email : null;
  } catch {
    return null;
  }
}
