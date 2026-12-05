import { timingSafeEqual } from "node:crypto";

import { decryptSecret, encryptSecret } from "@/lib/security/token-crypto";

/**
 * Cookie de ida e volta ao Google: guarda o state (contra CSRF), o verificador
 * PKCE e a usuária que iniciou. Cifrado e com validade curta.
 */
export const OAUTH_COOKIE = "sincro_google_oauth";
export const OAUTH_COOKIE_PATH = "/api/integracoes/google";
export const OAUTH_COOKIE_MAX_AGE = 600;

const CONTEXT = "oauth-state:google";

type OAuthState = { state: string; verifier: string; userId: string; createdAt: number };

export function sealOAuthState(value: Omit<OAuthState, "createdAt">, key: Buffer, now = Date.now()): string {
  return encryptSecret(JSON.stringify({ ...value, createdAt: now }), key, CONTEXT);
}

/** Devolve o verificador PKCE se o retorno do Google for legítimo; senão null. */
export function openOAuthState(
  sealed: string | undefined,
  params: { state: string | null; userId: string },
  key: Buffer,
  now = Date.now(),
): { verifier: string } | null {
  if (!sealed || !params.state) return null;
  let value: OAuthState;
  try {
    value = JSON.parse(decryptSecret(sealed, key, CONTEXT)) as OAuthState;
  } catch {
    return null;
  }
  if (now - value.createdAt > OAUTH_COOKIE_MAX_AGE * 1000 || value.userId !== params.userId) return null;
  const a = Buffer.from(value.state);
  const b = Buffer.from(params.state);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { verifier: value.verifier };
}

export function googleRedirectUri(appUrl: string): string {
  return `${appUrl}/api/integracoes/google/retorno`;
}
