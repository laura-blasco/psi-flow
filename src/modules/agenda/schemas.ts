import { z } from "zod";

import { intField, optionalMoneyField, optionalText, uuid } from "@/lib/forms/form-state";

import { isLocalDate, isLocalTime } from "./time";

/** Select opcional: "" vira null. */
const optionalId = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(uuid.nullable());

export const appointmentSchema = z
  .object({
    id: optionalId,
    patientId: optionalId,
    title: optionalText(120),
    serviceId: optionalId,
    officeId: optionalId,
    channelId: optionalId,
    modality: z.enum(["in_person", "online"], { error: "Escolha online ou presencial." }),
    date: z.string().trim().refine(isLocalDate, "Informe a data."),
    time: z.string().trim().refine(isLocalTime, "Informe o horário. Exemplo: 14:00"),
    /** Vazio = duração do serviço (ou 50 min). */
    durationMinutes: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(intField(5, 720, "Duração entre 5 e 720 minutos.").optional()),
    /** Vazio = valor do serviço. */
    price: optionalMoneyField(),
    notes: optionalText(500),
  })
  .superRefine((v, ctx) => {
    if (!v.patientId && !v.title) {
      ctx.addIssue({ code: "custom", path: ["title"], message: "Escolha a paciente ou dê um nome à consulta avulsa." });
    }
  });

export type AppointmentInput = z.infer<typeof appointmentSchema>;

export const statusSchema = z.object({
  id: uuid,
  status: z.enum(["scheduled", "done", "no_show", "cancelled"]),
});

export const paidSchema = z.object({
  id: uuid,
  paid: z.enum(["true", "false"]).transform((v) => v === "true"),
});
