import { NextResponse, type NextRequest } from "next/server";

import { publicEnv } from "@/lib/env";
import { buildContentSecurityPolicy, generateNonce } from "@/lib/security/csp";
import { refreshSession } from "@/lib/supabase/proxy";

/** Rotas acessíveis sem login. Todo o resto exige sessão válida. */
const PUBLIC_PATHS = [
  "/entrar",
  "/criar-conta",
  "/auth/confirmar",
  "/auth/sair",
  "/verifique-seu-email",
  "/esqueci-a-senha",
  "/privacidade",
  "/termos",
];

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const csp = buildContentSecurityPolicy({
    nonce,
    supabaseUrl: publicEnv().NEXT_PUBLIC_SUPABASE_URL,
    isDev: process.env.NODE_ENV === "development",
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const session = await refreshSession(request, requestHeaders);
  const { pathname } = request.nextUrl;

  let response: NextResponse;
  if (!session.userId && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("voltar", pathname);
    response = NextResponse.redirect(url);
    // Mantém cookies de sessão atualizados mesmo no redirecionamento.
    for (const cookie of session.response().cookies.getAll()) response.cookies.set(cookie);
  } else if (session.userId && (pathname === "/entrar" || pathname === "/criar-conta")) {
    response = NextResponse.redirect(new URL("/painel", request.url));
  } else {
    response = session.response();
  }

  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
