import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CurrentUser = { id: string; email: string | null; name: string };

/**
 * Camada de acesso: única forma de obter a usuária logada no servidor.
 * Valida o token (getClaims) e redireciona para o login se não houver sessão.
 * Memoizada por requisição.
 */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/entrar");

  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", claims.sub).maybeSingle();

  const email = typeof claims.email === "string" ? claims.email : null;
  return { id: claims.sub, email, name: profile?.full_name ?? email ?? "Você" };
});
