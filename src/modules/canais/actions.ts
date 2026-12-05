"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { NOT_FOUND_STATE, dbErrorState, saved } from "@/lib/forms/action-result";
import { checkbox, formDataToObject, toFieldErrors, uuid, type FormState } from "@/lib/forms/form-state";

import { channelSchema } from "./schemas";

function revalidate() {
  revalidatePath("/ajustes/canais");
  revalidatePath("/ajustes/contas");
  revalidatePath("/ajustes");
  // A Estrutura do negócio usa serviços, custos e taxas.
  revalidatePath("/negocio");
}

export async function saveChannel(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = channelSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { workspace, supabase } = await requireWorkspace();
  const row = {
    name: parsed.data.name,
    kind: parsed.data.kind,
    fee_bps: parsed.data.feePercent,
    fee_fixed_cents: parsed.data.feeFixed,
    payout_days: parsed.data.payoutDays,
    account_id: parsed.data.accountId,
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from("channels")
      .update(row)
      .eq("id", parsed.data.id)
      .eq("workspace_id", workspace.id)
      .select("id");
    if (error) return dbErrorState(error, "saveChannel");
    if (!data.length) return NOT_FOUND_STATE;
    revalidate();
    return saved("Canal atualizado.");
  }

  const { error } = await supabase.from("channels").insert({ ...row, workspace_id: workspace.id });
  if (error) return dbErrorState(error, "saveChannel");
  revalidate();
  return saved(`Canal “${parsed.data.name}” adicionado.`);
}

export async function setChannelArchived(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ id: uuid, archived: checkbox }).safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;

  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("channels")
    .update({ archived_at: parsed.data.archived ? new Date().toISOString() : null })
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("id");
  if (error) return dbErrorState(error, "setChannelArchived");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate();
  return saved(parsed.data.archived ? "Canal arquivado." : "Canal reativado.");
}
