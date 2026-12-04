"use server";

import { redirect } from "next/navigation";

import { siteUrl } from "@/lib/env";
import { VERSAO_DOCUMENTOS } from "@/modules/legal/responsavel";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { safeRedirectPath, signInSchema, signUpSchema, toFieldErrors, type FormState } from "./schemas";

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = { email: String(formData.get("email") ?? ""), password: String(formData.get("password") ?? "") };
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error), values: { email: raw.email } };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Mensagem genérica: não revela se o e-mail existe.
    return { error: "E-mail ou senha incorretos, ou e-mail ainda não confirmado.", values: { email: raw.email } };
  }

  redirect(safeRedirectPath(formData.get("voltar")));
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    acceptTerms: formData.get("acceptTerms") ?? undefined,
  };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error), values: { fullName: raw.fullName, email: raw.email } };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        // Prova do aceite (LGPD): qual versão dos termos e da política foi aceita, e quando.
        terms_version: VERSAO_DOCUMENTOS,
        terms_accepted_at: new Date().toISOString(),
      },
      emailRedirectTo: `${siteUrl()}/auth/confirmar`,
    },
  });

  if (error && error.code === "weak_password") {
    return {
      fieldErrors: { password: "Senha fraca ou já vazada em outros sites. Escolha outra." },
      values: raw as never,
    };
  }
  if (error && error.code !== "user_already_exists") {
    return { error: "Não foi possível criar a conta agora. Tente novamente em instantes." };
  }

  // Mesmo destino se o e-mail já existir, para não revelar contas cadastradas.
  redirect("/verifique-seu-email");
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/entrar");
}
