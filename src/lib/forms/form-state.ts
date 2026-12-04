import { z } from "zod";

import { cents, parseBRL, type Cents } from "@/lib/format/money";

/** Resultado de uma Server Action de formulário. */
export type FormState = {
  error?: string;
  fieldErrors?: Partial<Record<string, string>>;
  values?: Record<string, string>;
  /** Preenchido quando salvou; muda a cada envio para a tela reagir (limpar, avisar). */
  savedAt?: number;
  message?: string;
};

export function toFieldErrors(error: z.ZodError): Partial<Record<string, string>> {
  const out: Partial<Record<string, string>> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/** Converte FormData em objeto simples (só campos de texto). */
export function formDataToObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !key.startsWith("$ACTION")) out[key] = value;
  }
  return out;
}

// ----------------------------------------------------------------- campos comuns

/** Texto obrigatório, sem espaços nas pontas. */
export const requiredText = (label: string, max: number) =>
  z
    .string({ error: `Informe ${label}.` })
    .trim()
    .min(1, `Informe ${label}.`)
    .max(max, `Use no máximo ${max} caracteres.`);

/** Texto opcional: vazio vira null (o banco guarda nulo, não string vazia). */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .optional()
    .transform((v) => (v ? v : null));

export const uuid = z.uuid("Registro inválido.");

/** Valor em reais digitado ("150", "1.500,00") → centavos inteiros, não negativos. */
export const moneyField = (opts: { min?: number; label?: string } = {}) =>
  z
    .string({ error: "Informe o valor." })
    .trim()
    .min(1, "Informe o valor.")
    .transform((v, ctx): Cents => {
      const value = parseBRL(v);
      if (value === null) {
        ctx.addIssue({ code: "custom", message: "Valor inválido. Exemplo: 150,00" });
        return z.NEVER;
      }
      if (value < (opts.min ?? 0)) {
        ctx.addIssue({ code: "custom", message: opts.min ? "O valor precisa ser maior que zero." : "Valor inválido." });
        return z.NEVER;
      }
      if (value > 100_000_000) {
        ctx.addIssue({ code: "custom", message: "Valor alto demais." });
        return z.NEVER;
      }
      return value;
    });

/** Igual a moneyField, mas vazio vira null. */
export const optionalMoneyField = () =>
  z
    .string()
    .trim()
    .optional()
    .transform((v, ctx): Cents | null => {
      if (!v) return null;
      const value = parseBRL(v);
      if (value === null || value < 0 || value > 100_000_000) {
        ctx.addIssue({ code: "custom", message: "Valor inválido. Exemplo: 35,00" });
        return z.NEVER;
      }
      return cents(value);
    });

/** Inteiro digitado num campo de texto, dentro de um intervalo. */
export const intField = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, message)
    .transform(Number)
    .pipe(z.number().int().min(min, message).max(max, message));

/** Checkbox de arquivamento etc.: "on" → true. */
export const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true");
