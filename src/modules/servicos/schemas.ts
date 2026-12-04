import { z } from "zod";

import { intField, moneyField, requiredText, uuid } from "@/lib/forms/form-state";

const optionalId = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(uuid.nullable());

export const serviceSchema = z
  .object({
    id: uuid.optional(),
    name: requiredText("o nome do serviço", 80),
    kind: z.enum(["session", "room_rental"]).optional().default("session"),
    pricing: z.enum(["per_session", "per_hour", "package"]).optional().default("per_session"),
    durationMinutes: intField(5, 600, "Duração entre 5 e 600 minutos."),
    price: moneyField(),
    packageSessions: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(intField(2, 100, "Entre 2 e 100 encontros.").optional()),
    officeId: optionalId,
  })
  .superRefine((v, ctx) => {
    if (v.pricing === "package" && v.packageSessions === undefined) {
      ctx.addIssue({ code: "custom", path: ["packageSessions"], message: "Quantos encontros? Exemplo: 4" });
    }
    if (v.kind === "room_rental" && !v.officeId) {
      ctx.addIssue({ code: "custom", path: ["officeId"], message: "Escolha a sala que você subloca." });
    }
  })
  .transform((v) => ({
    ...v,
    // Só pacote guarda número de encontros (o banco também exige).
    packageSessions: v.pricing === "package" ? (v.packageSessions ?? null) : null,
  }));

export type ServiceInput = z.infer<typeof serviceSchema>;
