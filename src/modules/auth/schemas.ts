import { z } from "zod";

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Informe um e-mail válido."));

/** Mesma regra configurada no Supabase Auth (supabase/config.jsonc). */
export const PASSWORD_MIN_LENGTH = 10;

export const password = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`)
  .max(72, "A senha pode ter no máximo 72 caracteres.")
  .regex(/[a-z]/, "Inclua pelo menos uma letra minúscula.")
  .regex(/[A-Z]/, "Inclua pelo menos uma letra maiúscula.")
  .regex(/\d/, "Inclua pelo menos um número.");

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Informe sua senha.").max(72),
});

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Informe seu nome.").max(120),
  email,
  password,
  acceptTerms: z.literal("on", { error: "É preciso aceitar os termos e a política de privacidade." }),
});

const ORIGEM_INTERNA = "http://sincro.invalid";

/**
 * Só aceita caminhos internos, para evitar redirecionamento aberto (open redirect).
 * Recusa caracteres de controle e barra invertida em qualquer posição: o navegador
 * descarta tab e quebra de linha e trata "\\" como "/", então "/<tab>/site.com"
 * viraria "//site.com". Por fim, confere que o endereço resolvido continua no próprio app.
 */
export function safeRedirectPath(value: unknown, fallback = "/painel"): string {
  if (typeof value !== "string" || value.length > 2000) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback;

  const url = new URL(value, ORIGEM_INTERNA);
  if (url.origin !== ORIGEM_INTERNA) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}

export { toFieldErrors, type FormState } from "@/lib/forms/form-state";
