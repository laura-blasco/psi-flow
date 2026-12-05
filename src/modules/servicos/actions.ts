"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { NOT_FOUND_STATE, dbErrorState, saved } from "@/lib/forms/action-result";
import { checkbox, formDataToObject, toFieldErrors, uuid, type FormState } from "@/lib/forms/form-state";

import { serviceSchema } from "./schemas";

function revalidate() {
  revalidatePath("/ajustes/servicos");
  revalidatePath("/ajustes");
  // A Estrutura do negócio usa serviços, custos e taxas.
  revalidatePath("/negocio");
}

export async function saveService(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = serviceSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { workspace, supabase } = await requireWorkspace();
  const row = {
    name: parsed.data.name,
    kind: parsed.data.kind,
    pricing: parsed.data.pricing,
    duration_minutes: parsed.data.durationMinutes,
    price_cents: parsed.data.price,
    package_sessions: parsed.data.packageSessions,
    office_id: parsed.data.officeId,
  };

  // A sala precisa ser deste espaço (a chave composta do banco também garante).
  if (row.office_id) {
    const { data: office } = await supabase
      .from("offices")
      .select("id")
      .eq("id", row.office_id)
      .eq("workspace_id", workspace.id)
      .maybeSingle();
    if (!office) return { fieldErrors: { officeId: "Sala não encontrada." } };
  }

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from("services")
      .update(row)
      .eq("id", parsed.data.id)
      .eq("workspace_id", workspace.id)
      .select("id");
    if (error) return dbErrorState(error, "saveService");
    if (!data.length) return NOT_FOUND_STATE;
    revalidate();
    return saved("Serviço atualizado.");
  }

  const { error } = await supabase.from("services").insert({ ...row, workspace_id: workspace.id });
  if (error) return dbErrorState(error, "saveService");
  revalidate();
  return saved(`Serviço “${parsed.data.name}” adicionado.`);
}

export async function setServiceArchived(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ id: uuid, archived: checkbox }).safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;

  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("services")
    .update({ archived_at: parsed.data.archived ? new Date().toISOString() : null })
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("id");
  if (error) return dbErrorState(error, "setServiceArchived");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate();
  return saved(parsed.data.archived ? "Serviço arquivado." : "Serviço reativado.");
}
