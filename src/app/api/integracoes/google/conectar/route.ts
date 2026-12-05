import { NextResponse, type NextRequest } from "next/server";

import { requireUser } from "@/lib/auth/current-user";
import { siteUrl } from "@/lib/env";
import { calendarEnv } from "@/lib/env-server";
import { buildAuthorizationUrl, createPkce, createState } from "@/modules/agenda-google/google/oauth";
import {
  googleRedirectUri,
  OAUTH_COOKIE,
  OAUTH_COOKIE_MAX_AGE,
  OAUTH_COOKIE_PATH,
  sealOAuthState,
} from "@/modules/agenda-google/oauth-state";

/** Começa a conexão: leva a psicóloga à tela de permissão do Google. */
export async function GET(request: NextRequest) {
  const user = await requireUser();
  const config = calendarEnv();
  if (!config.ok) {
    return NextResponse.redirect(new URL("/ajustes/agenda-google?aviso=nao-configurado", request.url));
  }

  const { verifier, challenge } = createPkce();
  const state = createState();
  const response = NextResponse.redirect(
    buildAuthorizationUrl({
      clientId: config.env.googleClientId,
      redirectUri: googleRedirectUri(siteUrl()),
      state,
      codeChallenge: challenge,
    }),
  );
  response.cookies.set(OAUTH_COOKIE, sealOAuthState({ state, verifier, userId: user.id }, config.env.tokenKey), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: OAUTH_COOKIE_PATH,
    maxAge: OAUTH_COOKIE_MAX_AGE,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
