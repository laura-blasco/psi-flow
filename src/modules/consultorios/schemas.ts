import { z } from "zod";

import { intField, moneyField, optionalMoneyField, optionalText, requiredText, uuid } from "@/lib/forms/form-state";

export const officeSchema = z
  .object({
    id: uuid.optional(),
    name: requiredText("o nome do consultório", 80),
    kind: z.enum(["own", "hourly", "virtual"], { error: "Escolha o tipo." }),
    hourlyRate: optionalMoneyField(),
    address: optionalText(300),
  })
  .transform((o) => ({
    ...o,
    // Valor por hora só existe em sala sublocada por hora (o banco também exige).
    hourlyRate: o.kind === "hourly" ? o.hourlyRate : null,
  }));

export type OfficeInput = z.infer<typeof officeSchema>;

export const costSchema = z.object({
  id: uuid.optional(),
  officeId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(uuid.nullable()),
  description: requiredText("a descrição", 120),
  amount: moneyField({ min: 1 }),
  kind: z.enum(["fixed", "variable"], { error: "Escolha fixo ou variável." }),
  recurrence: z.enum(["monthly", "yearly"], { error: "Escolha a recorrência." }),
  dueDay: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(intField(1, 31, "Dia entre 1 e 31.").optional())
    .transform((v) => v ?? null),
});

export type CostInput = z.infer<typeof costSchema>;
