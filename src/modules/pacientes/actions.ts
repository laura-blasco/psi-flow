"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { NOT_FOUND_STATE, dbErrorState, saved } from "@/lib/forms/action-result";
import { checkbox, formDataToObject, toFieldErrors, uuid, type FormState } from "@/lib/forms/form-state";

import { idSchema, patientLinkSchema, patientNoteSchema, patientProfileSchema, patientQuickSchema } from "./schemas";

// Atenção (LGPD): nada aqui registra nome, contato ou notas em log.
// Erros do banco são logados só pelo código (ver dbErrorState).

function revalidate(patientId?: string) {
  revalidatePath("/pacientes");
  if (patientId) revalidatePath(`/pacientes/${patientId}`);
}

export async function createPatient(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = patientQuickSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { workspace, supabase } = await requireWorkspace();
  const { error } = await supabase
    .from("patients")
    .insert({ workspace_id: workspace.id, full_name: parsed.data.fullName });
  if (error) return dbErrorState(error, "createPatient");
  revalidate();
  return saved(`Cadastro criado: ${parsed.data.fullName}. Pode digitar o próximo nome.`);
}

export async function savePatientProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = patientProfileSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { workspace, supabase } = await requireWorkspace();
  const { id, fullName, ...rest } = parsed.data;
  const { data, error } = await supabase
    .from("patients")
    .update({ full_name: fullName, ...rest })
    .eq("id", id)
    .eq("workspace_id", workspace.id)
    .select("id");
  if (error) return dbErrorState(error, "savePatientProfile");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate(id);
  return saved("Perfil salvo.");
}

export async function setPatientArchived(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ id: uuid, archived: checkbox }).safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;

  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("patients")
    .update({ archived_at: parsed.data.archived ? new Date().toISOString() : null })
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("id");
  if (error) return dbErrorState(error, "setPatientArchived");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate(parsed.data.id);
  return saved(parsed.data.archived ? "Paciente arquivada." : "Paciente reativada.");
}

/** Exclusão definitiva: só de paciente já arquivada e com confirmação explícita. */
export async function deletePatient(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ id: uuid, confirm: z.literal("on") }).safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: "Marque a confirmação para apagar." };

  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("patients")
    .delete()
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .not("archived_at", "is", null)
    .select("id");
  if (error) return dbErrorState(error, "deletePatient");
  if (!data.length) return { error: "Arquive a paciente antes de apagar de vez." };
  revalidate();
  redirect("/pacientes?apagada=1");
}

export async function addPatientLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = patientLinkSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { workspace, supabase } = await requireWorkspace();
  const { error } = await supabase.from("patient_links").insert({
    workspace_id: workspace.id,
    patient_id: parsed.data.patientId,
    kind: parsed.data.kind,
    label: parsed.data.label,
    url: parsed.data.url,
  });
  if (error) {
    if (error.code === "23503") return NOT_FOUND_STATE;
    return dbErrorState(error, "addPatientLink");
  }
  revalidate(parsed.data.patientId);
  return saved("Link adicionado.");
}

export async function deletePatientLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = idSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;

  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("patient_links")
    .delete()
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("patient_id");
  if (error) return dbErrorState(error, "deletePatientLink");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate(data[0]?.patient_id);
  return saved("Link removido.");
}

export async function addPatientNote(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = patientNoteSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { workspace, supabase } = await requireWorkspace();
  const { error } = await supabase.from("patient_notes").insert({
    workspace_id: workspace.id,
    patient_id: parsed.data.patientId,
    body: parsed.data.body,
  });
  if (error) {
    if (error.code === "23503") return NOT_FOUND_STATE;
    return dbErrorState(error, "addPatientNote");
  }
  revalidate(parsed.data.patientId);
  return saved("Comentário salvo.");
}

export async function deletePatientNote(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = idSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;

  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("patient_notes")
    .delete()
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("patient_id");
  if (error) return dbErrorState(error, "deletePatientNote");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate(data[0]?.patient_id);
  return saved("Comentário removido.");
}
