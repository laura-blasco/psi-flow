import { after, NextResponse, type NextRequest } from "next/server";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { siteUrl } from "@/lib/env";
import { calendarContext, saveGoogleConnection } from "@/modules/agenda-google/connections";
import {
  emailFromIdToken,
  exchangeCode,
  GOOGLE_SCOPES,
  GoogleOAuthError,
  revokeToken,
} from "@/modules/agenda-google/google/oauth";
import {
  googleRedirectUri,
  OAUTH_COOKIE,
  OAUTH_COOKIE_PATH,
  openOAuthState,
} from "@/modules/agenda-google/oauth-state";
import { syncPendingCalendarEvents } from "@/modules/agenda-google/sync";

/** Volta do Google com o código de autorização. */
export async function GET(request: NextRequest) {
  const { user, workspace } = await requireWorkspace();
  const params = request.nextUrl.searchParams;

  const finish = (aviso: string) => {
    const response = NextResponse.redirect(new URL(`/ajustes/agenda-google?aviso=${aviso}`, request.url));
    response.cookies.set(OAUTH_COOKIE, "", { path: OAUTH_COOKIE_PATH, maxAge: 0 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  };

  const ctx = calendarContext();
  if (!ctx) return finish("nao-configurado");

  const verified = openOAuthState(
    request.cookies.get(OAUTH_COOKIE)?.value,
    { state: params.get("state"), userId: user.id },
    ctx.env.tokenKey,
  );
  if (!verified) return finish("expirou");
  if (params.get("error")) return finish("cancelado");

  const code = params.get("code");
  if (!code) return finish("erro");

  try {
    const tokens = await exchangeCode(
      {
        clientId: ctx.env.googleClientId,
        clientSecret: ctx.env.googleClientSecret,
        redirectUri: googleRedirectUri(siteUrl()),
        code,
        codeVerifier: verified.verifier,
      },
      ctx.fetchImpl,
    );

    // Na tela do Google dá para desmarcar permissões. Sem a da agenda, não há o que fazer.
    if (!tokens.scopes.includes(GOOGLE_SCOPES.appCalendar)) {
      await revokeToken(tokens.refreshToken ?? tokens.accessToken, ctx.fetchImpl);
      return finish("permissao");
    }

    await saveGoogleConnection(ctx, {
      workspaceId: workspace.id,
      userId: user.id,
      tokens,
      email: emailFromIdToken(tokens.idToken),
    });
  } catch (error) {
    const kind = error instanceof GoogleOAuthError ? error.code : "unexpected";
    console.error("[agenda-google] falha ao conectar", { kind });
    return finish("erro");
  }

  after(() => syncPendingCalendarEvents(workspace.id));
  return finish("conectado");
}
