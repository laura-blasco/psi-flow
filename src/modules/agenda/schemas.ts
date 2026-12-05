import { z } from "zod";

import { intField, optionalMoneyField, optionalText, uuid } from "@/lib/forms/form-state";

import { MAX_PACKAGE_SESSIONS, MIN_PACKAGE_SESSIONS } from "./pacote-marcacao";
import { MAX_OCCURRENCES } from "./recorrencia";
import { isLocalDate, isLocalTime } from "./time";

/** Select opcional: "" vira null. */
const optionalId = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(uuid.nullable());

/** Valor do seletor de paciente que abre o cadastro rápido ali mesmo. */
export const NEW_PATIENT = "nova";

export const appointmentSchema = z
  .object({
    id: optionalId,
    patientId: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v && v !== NEW_PATIENT ? v : null))
      .pipe(uuid.nullable()),
    /** Cadastro rápido na marcação: só o nome (vale quando nenhuma paciente foi escolhida). */
    newPatientName: optionalText(160),
    title: optionalText(120),
    serviceId: optionalId,
    /** Atendimento ou sublocação de sala (o serviço escolhido tem a palavra final). */
    kind: z.enum(["session", "room_rental"]).optional().default("session"),
    /** Pacote usado. Vazio com serviço de pacote = criar o pacote ao marcar. */
    packageId: optionalId,
    /**
     * Encontros do pacote (novo ou o escolhido). O cadastro do serviço só
     * pré-preenche: dá para mudar na hora de marcar. Vazio = não mexe.
     */
    packageSessions: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(
        intField(
          MIN_PACKAGE_SESSIONS,
          MAX_PACKAGE_SESSIONS,
          `Entre ${MIN_PACKAGE_SESSIONS} e ${MAX_PACKAGE_SESSIONS} encontros.`,
        ).optional(),
      ),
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
    /** Vazio = valor do serviço. Com pacote, é o valor do pacote inteiro. */
    price: optionalMoneyField(),
    notes: optionalText(500),
    /** Repetir: "" = não, "1" = semanal, "2" = quinzenal (só ao marcar). */
    repeat: z.enum(["", "1", "2"]).optional().default(""),
    /** Termina depois de N atendimentos ou numa data. */
    endKind: z.enum(["count", "until"]).optional().default("count"),
    count: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(intField(2, MAX_OCCURRENCES, `Entre 2 e ${MAX_OCCURRENCES} atendimentos.`).optional()),
    until: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined)),
    /** Ao editar atendimento de uma série: só esta ou esta e as próximas. */
    scope: z.enum(["one", "following"]).optional().default("one"),
  })
  .superRefine((v, ctx) => {
    if (!v.patientId && !v.newPatientName && !v.title) {
      ctx.addIssue({
        code: "custom",
        path: ["title"],
        message: "Escolha a paciente ou dê um nome ao atendimento avulso.",
      });
    }
    if (!v.repeat || v.id) return;
    if (v.endKind === "count" && v.count === undefined) {
      ctx.addIssue({ code: "custom", path: ["count"], message: "Quantos atendimentos? Exemplo: 10" });
    }
    if (v.endKind === "until") {
      if (!v.until || !isLocalDate(v.until)) {
        ctx.addIssue({ code: "custom", path: ["until"], message: "Informe a data final." });
      } else if (v.until < v.date) {
        ctx.addIssue({ code: "custom", path: ["until"], message: "A data final vem depois do primeiro dia." });
      }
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
  /** Conta escolhida ao marcar como pago (opcional; sem ela o banco usa a do canal ou a padrão). */
  accountId: optionalId,
});

export const idSchema = z.object({ id: uuid });
