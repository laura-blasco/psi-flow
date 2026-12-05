import { z } from "zod";

import { moneyField, optionalText, uuid } from "@/lib/forms/form-state";

import { contaOpcional } from "@/modules/contas/schemas";

import { categoriaValida } from "./lancamentos";

const vazioViraNulo = (v: string | undefined) => (v ? v : null);

/** Data do calendário "AAAA-MM-DD" que existe de verdade (nada de 31/02). */
const dia = z
  .string({ error: "Informe a data." })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
  .refine((v) => {
    const d = new Date(`${v}T12:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && v >= "2000-01-01" && v <= "2100-12-31";
  }, "Data inválida.");

/** Lançamento avulso: valida no servidor, mesmo que a tela já tenha validado. */
export const lancamentoSchema = z
  .object({
    id: uuid.optional(),
    direction: z.enum(["in", "out"], { error: "Escolha entrada ou saída." }),
    amount: moneyField({ min: 1 }),
    occurredOn: dia,
    category: z.string().trim().max(20).optional().transform(vazioViraNulo),
    description: optionalText(120),
    officeId: z.string().optional().transform(vazioViraNulo).pipe(uuid.nullable()),
    accountId: contaOpcional,
  })
  .refine((l) => categoriaValida(l.direction, l.category), {
    path: ["category"],
    message: "Categoria inválida para este tipo.",
  });

export type LancamentoInput = z.infer<typeof lancamentoSchema>;
