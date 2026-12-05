import { z } from "zod";

import { optionalText, requiredText } from "@/lib/forms/form-state";
import { safeUrl } from "@/modules/pacientes/schemas";

import { FUSOS } from "./fusos";

/** Opcional que não aceita só espaços (o banco recusa texto em branco). */
const telefone = optionalText(40).refine(
  (v) => v === null || /^[\d\s()+\-.]{8,40}$/.test(v),
  "Telefone inválido. Exemplo: (11) 98888-7777",
);

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "E-mail longo demais.")
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.email("E-mail inválido.").nullable());

/** Site: vazio vira nulo; sem protocolo ganha https:// (mesma regra dos links de paciente). */
const site = z
  .string()
  .trim()
  .max(300, "Link longo demais.")
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(safeUrl.nullable());

/**
 * Instagram: aceita "@ana.psi", "ana.psi" ou o link do perfil e guarda só o
 * nome de usuário.
 */
const instagram = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((v) => {
    if (!v) return null;
    const semLink = v.replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, "");
    return semLink.replace(/^@/, "");
  })
  .refine((v) => v === null || /^[A-Za-z0-9._]{1,30}$/.test(v), "Use só o nome de usuário, ex.: @ana.psi");

/** Dados da conta (nome da pessoa, nome do consultório, fuso) + perfil profissional. */
export const perfilSchema = z.object({
  fullName: requiredText("seu nome", 120),
  workspaceName: requiredText("o nome do consultório ou da sua marca", 120),
  timezone: z.enum(FUSOS.map((f) => f.value) as [string, ...string[]], { error: "Escolha um fuso horário." }),
  professionalTitle: optionalText(80),
  councilRegistration: optionalText(40),
  specialties: optionalText(300),
  approach: optionalText(120),
  audience: optionalText(120),
  bio: optionalText(1000),
  phone: telefone,
  contactEmail: email,
  website: site,
  instagram,
  pixKey: optionalText(140),
});

export type PerfilInput = z.infer<typeof perfilSchema>;
