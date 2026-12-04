"use server";

import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/current-user";
import { siteUrl } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { forgotPasswordSchema, RECOVERY_FLAG, resetPasswordSchema } from "./recovery";
import { toFieldErrors, type FormState } from "./schemas";

export type ForgotPasswordState = FormState & { sent?: boolean };

export async function requestPasswordReset(
  _prev: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const raw = { email: String(formData.get("email") ?? "") };
  const parsed = forgotPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error), values: raw };
  }

  const supabase = await createSupabaseServerClient();
  // O resultado é ignorado de propósito: e-mail inexistente, limite de envio
  // ou falha mostram a mesma resposta, para não revelar quem tem conta.
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/auth/confirmar?tipo=${RECOVERY_FLAG}`,
  });

  return { sent: true };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const raw = {
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };
  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });

  if (error?.code === "weak_password") {
    return { fieldErrors: { password: "Senha fraca ou já vazada em outros sites. Escolha outra." } };
  }
  if (error?.code === "same_password") {
    return { fieldErrors: { password: "Escolha uma senha diferente da atual." } };
  }
  if (error?.code === "reauthentication_needed" || error?.code === "session_not_found") {
    return { error: "Por segurança, peça um novo link de recuperação e tente de novo." };
  }
  if (error) {
    return { error: "Não foi possível trocar a senha agora. Tente novamente em instantes." };
  }

  // Encerra todas as sessões (inclusive em outros aparelhos) e pede login com a senha nova.
  await supabase.auth.signOut({ scope: "global" });
  redirect("/entrar?aviso=senha-alterada");
}
