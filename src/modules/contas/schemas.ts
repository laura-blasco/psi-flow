import { z } from "zod";

import { parseBRL } from "@/lib/format/money";
import { checkbox, optionalText, requiredText, uuid } from "@/lib/forms/form-state";

const vazioViraNulo = (v: string | undefined) => (v ? v : null);

/** Saldo digitado ("1.500,00", "-200"): centavos inteiros, pode ser negativo; vazio = 0. */
export const saldoField = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx): number => {
    if (!v) return 0;
    const negativo = /^[-−]/.test(v);
    const valor = parseBRL(v.replace(/^[-−]\s*/, ""));
    if (valor === null || valor > 1_000_000_000) {
      ctx.addIssue({ code: "custom", message: "Saldo inválido. Exemplo: 1.500,00 ou -200,00" });
      return z.NEVER;
    }
    return negativo ? -valor : valor;
  });

const dia = z
  .string({ error: "Informe a data." })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
  .refine((v) => {
    const d = new Date(`${v}T12:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && v >= "2000-01-01" && v <= "2100-12-31";
  }, "Data inválida.");

export const contaSchema = z.object({
  id: uuid.optional(),
  name: requiredText("o nome da conta", 60),
  kind: z.enum(["bank", "wallet", "cash"], { error: "Escolha o tipo." }),
  bank: optionalText(60),
  openingBalance: saldoField,
  openingOn: dia,
  isDefault: checkbox,
});
export type ContaInput = z.infer<typeof contaSchema>;

/** Conta opcional num formulário: vazio = sem conta. */
export const contaOpcional = z.string().optional().transform(vazioViraNulo).pipe(uuid.nullable());

export const origemSchema = z.enum(["atendimento", "pacote", "avulso"]);

export const conferirSchema = z.object({
  origem: origemSchema,
  id: uuid,
  conferido: checkbox,
});

export const moverSchema = z.object({
  origem: origemSchema,
  id: uuid,
  accountId: contaOpcional,
});
