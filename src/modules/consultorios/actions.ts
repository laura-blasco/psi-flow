"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { NOT_FOUND_STATE, dbErrorState, saved } from "@/lib/forms/action-result";
import { checkbox, formDataToObject, toFieldErrors, uuid, type FormState } from "@/lib/forms/form-state";

import { costSchema, officeSchema } from "./schemas";

const PATH = "/ajustes/consultorios";

function revalidate(officeId?: string | null) {
  revalidatePath(PATH);
  revalidatePath("/ajustes");
  // A Estrutura do negócio usa serviços, custos e taxas.
  revalidatePath("/negocio");
  if (officeId) revalidatePath(`${PATH}/${officeId}`);
}

export async function saveOffice(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = officeSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { workspace, supabase } = await requireWorkspace();
  const row = {
    name: parsed.data.name,
    kind: parsed.data.kind,
    hourly_rate_cents: parsed.data.hourlyRate,
    address: parsed.data.address,
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from("offices")
      .update(row)
      .eq("id", parsed.data.id)
      .eq("workspace_id", workspace.id)
      .select("id");
    if (error) return dbErrorState(error, "saveOffice");
    if (!data.length) return NOT_FOUND_STATE;
    revalidate(parsed.data.id);
    return saved("Consultório atualizado.");
  }

  const { error } = await supabase.from("offices").insert({ ...row, workspace_id: workspace.id });
  if (error) return dbErrorState(error, "saveOffice");
  revalidate();
  return saved(`Consultório “${parsed.data.name}” adicionado.`);
}

const archiveSchema = z.object({ id: uuid, archived: checkbox });

export async function setOfficeArchived(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = archiveSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;

  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("offices")
    .update({ archived_at: parsed.data.archived ? new Date().toISOString() : null })
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("id");
  if (error) return dbErrorState(error, "setOfficeArchived");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate(parsed.data.id);
  return saved(parsed.data.archived ? "Consultório arquivado." : "Consultório reativado.");
}

export async function saveCost(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = costSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { workspace, supabase } = await requireWorkspace();
  const row = {
    office_id: parsed.data.officeId,
    description: parsed.data.description,
    amount_cents: parsed.data.amount,
    kind: parsed.data.kind,
    recurrence: parsed.data.recurrence,
    due_day: parsed.data.dueDay,
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from("costs")
      .update(row)
      .eq("id", parsed.data.id)
      .eq("workspace_id", workspace.id)
      .select("id");
    if (error) return dbErrorState(error, "saveCost");
    if (!data.length) return NOT_FOUND_STATE;
    revalidate(parsed.data.officeId);
    return saved("Custo atualizado.");
  }

  const { error } = await supabase.from("costs").insert({ ...row, workspace_id: workspace.id });
  if (error) return dbErrorState(error, "saveCost");
  revalidate(parsed.data.officeId);
  return saved(`Custo “${parsed.data.description}” adicionado.`);
}

export async function deleteCost(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ id: uuid }).safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;

  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("costs")
    .delete()
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("office_id");
  if (error) return dbErrorState(error, "deleteCost");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate(data[0]?.office_id);
  return saved("Custo removido.");
}
