import { z } from "zod";

import { email, password } from "./schemas";

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, confirmPassword: z.string().max(72) })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "As senhas não são iguais.",
  });

/** Marca colocada no link de recuperação para o /auth/confirmar saber para onde levar. */
export const RECOVERY_FLAG = "recuperacao";

/**
 * Para onde levar a pessoa depois que o link do e-mail foi validado.
 * Recuperação de senha vai para a tela de nova senha; o resto, para o painel.
 */
export function destinationAfterConfirm({ type, tipo }: { type?: string | null; tipo?: string | null }): string {
  return type === "recovery" || tipo === RECOVERY_FLAG ? "/redefinir-senha" : "/painel";
}

/** Aviso mostrado no login quando o link falha. */
export function invalidLinkNotice({ type, tipo }: { type?: string | null; tipo?: string | null }): string {
  return type === "recovery" || tipo === RECOVERY_FLAG ? "recuperacao-invalida" : "link-invalido";
}
