import { z } from "zod";

import { checkbox, intField, moneyField, optionalMoneyField, optionalText, uuid } from "@/lib/forms/form-state";
import { isLocalDate } from "@/modules/agenda/time";

const optionalId = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(uuid.nullable());

const localDate = z.string().trim().refine(isLocalDate, "Informe a data.");

/** Vender um pacote sem marcar consulta (as consultas usam os encontros depois). */
export const sellPackageSchema = z
  .object({
    patientId: optionalId,
    title: optionalText(120),
    serviceId: uuid,
    /** Vazio = valor do serviço. */
    price: optionalMoneyField(),
    channelId: optionalId,
    officeId: optionalId,
    soldOn: localDate,
    paid: checkbox,
    notes: optionalText(500),
  })
  .superRefine((v, ctx) => {
    if (!v.patientId && !v.title) {
      ctx.addIssue({ code: "custom", path: ["title"], message: "Escolha a paciente ou escreva quem contratou." });
    }
  });

export const editPackageSchema = z.object({
  id: uuid,
  price: moneyField(),
  sessionsTotal: intField(1, 100, "Entre 1 e 100 encontros."),
  soldOn: localDate,
  notes: optionalText(500),
});

export const packagePaidSchema = z.object({
  id: uuid,
  paid: z.enum(["true", "false"]).transform((v) => v === "true"),
  /** Conta escolhida ao marcar como pago (opcional; sem ela o banco usa a do canal ou a padrão). */
  accountId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(uuid.nullable()),
});

export const packageIdSchema = z.object({ id: uuid });
