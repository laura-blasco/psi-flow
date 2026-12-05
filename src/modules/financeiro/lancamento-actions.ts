"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { NOT_FOUND_STATE, dbErrorState, saved } from "@/lib/forms/action-result";
import { formDataToObject, toFieldErrors, uuid, type FormState } from "@/lib/forms/form-state";
import { formatBRL } from "@/lib/format/money";

import { lancamentoSchema } from "./lancamento-schema";

function revalidate() {
  revalidatePath("/financeiro");
  revalidatePath("/financeiro/lancamentos");
  revalidatePath("/financeiro/simulador");
  revalidatePath("/financeiro/contas", "layout");
}

export async function saveLancamento(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = lancamentoSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { workspace, supabase } = await requireWorkspace();
  const l = parsed.data;
  const row = {
    direction: l.direction,
    amount_cents: l.amount,
    occurred_on: l.occurredOn,
    category: l.category,
    description: l.description,
    office_id: l.officeId,
    account_id: l.accountId,
  };

  if (l.id) {
    // Mudou valor, data, tipo ou conta: o que foi conferido precisa ser conferido de novo.
    const { data: antes } = await supabase
      .from("cash_entries")
      .select("direction, amount_cents, occurred_on, account_id")
      .eq("id", l.id)
      .eq("workspace_id", workspace.id)
      .maybeSingle();
    const mudouDinheiro =
      !antes ||
      antes.direction !== row.direction ||
      antes.amount_cents !== row.amount_cents ||
      antes.occurred_on !== row.occurred_on ||
      antes.account_id !== row.account_id;
    const { data, error } = await supabase
      .from("cash_entries")
      .update(mudouDinheiro ? { ...row, reconciled_at: null } : row)
      .eq("id", l.id)
      .eq("workspace_id", workspace.id)
      .select("id");
    if (error) return dbErrorState(error, "saveLancamento");
    if (!data.length) return NOT_FOUND_STATE;
    revalidate();
    return saved("Lançamento atualizado.");
  }

  const { error } = await supabase.from("cash_entries").insert({ ...row, workspace_id: workspace.id });
  if (error) return dbErrorState(error, "saveLancamento");
  revalidate();
  return saved(`${l.direction === "in" ? "Entrada" : "Saída"} de ${formatBRL(l.amount)} lançada.`);
}

export async function deleteLancamento(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ id: uuid }).safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;

  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from("cash_entries")
    .delete()
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("id");
  if (error) return dbErrorState(error, "deleteLancamento");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate();
  return saved("Lançamento removido.");
}
