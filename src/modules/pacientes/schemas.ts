import { z } from "zod";

import { optionalText, requiredText, uuid } from "@/lib/forms/form-state";

const fullName = requiredText("o nome", 160);

/** Cadastro rápido: só o nome. */
export const patientQuickSchema = z.object({ fullName });

/** Perfil completo: tudo opcional menos o nome. */
export const patientProfileSchema = z.object({
  id: uuid,
  fullName,
  phone: optionalText(40).refine((v) => v === null || /^[\d\s()+\-.]{8,40}$/.test(v), "Telefone inválido."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .optional()
    .transform((v) => (v ? v : null))
    .pipe(z.email("E-mail inválido.").nullable()),
  address: optionalText(300),
  summary: optionalText(2000),
});

export type PatientProfileInput = z.infer<typeof patientProfileSchema>;

/**
 * Links aceitos: só http(s). Se a pessoa colar sem o protocolo
 * ("drive.google.com/..."), completamos com https://.
 */
export const safeUrl = z
  .string({ error: "Cole o link." })
  .trim()
  .min(1, "Cole o link.")
  .max(2000, "Link longo demais.")
  .transform((v) => (/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`))
  .pipe(z.url({ protocol: /^https?$/, hostname: z.regexes.domain, error: "Link inválido. Use um endereço https://" }));

export const patientLinkSchema = z.object({
  patientId: uuid,
  kind: z.enum(["document", "useful"], { error: "Escolha o tipo de link." }),
  label: requiredText("um nome para o link", 120),
  url: safeUrl,
});

export const patientNoteSchema = z.object({
  patientId: uuid,
  body: requiredText("o comentário", 5000),
});

export const idSchema = z.object({ id: uuid });
