import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseAuthCookie, SESSAO_ENCERRADA } from "@/modules/auth/sessao";

/**
 * Encerra a sessão deste navegador e leva ao login.
 * Usada quando o token ainda é válido mas a conta não existe mais (ou ficou sem espaço de trabalho):
 * o signOut do Supabase pode falhar nesse caso, então os cookies de sessão também são apagados à mão,
 * senão o proxy veria a sessão e mandaria de volta ao /painel.
 */
export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);

  const destino = new URL("/entrar", request.url);
  if (request.nextUrl.searchParams.get("aviso") === SESSAO_ENCERRADA)
    destino.searchParams.set("aviso", SESSAO_ENCERRADA);

  const response = NextResponse.redirect(destino);
  for (const { name } of request.cookies.getAll()) {
    if (isSupabaseAuthCookie(name)) response.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
  return response;
}
