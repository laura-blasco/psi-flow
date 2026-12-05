"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { NOT_FOUND_STATE, dbErrorState, saved } from "@/lib/forms/action-result";
import { checkbox, formDataToObject, toFieldErrors, uuid, type FormState } from "@/lib/forms/form-state";

import { conferirSchema, contaSchema, moverSchema } from "./schemas";

function revalidate() {
  revalidatePath("/ajustes/contas");
  revalidatePath("/ajustes");
  revalidatePath("/financeiro", "layout");
  revalidatePath("/agenda", "layout");
}

const TABELA = { atendimento: "appointments", pacote: "packages", avulso: "cash_entries" } as const;

export async function saveConta(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = contaSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { workspace, supabase } = await requireWorkspace();
  const c = parsed.data;
  const row = {
    name: c.name,
    kind: c.kind,
    bank: c.kind === "cash" ? null : c.bank,
    opening_balance_cents: c.openingBalance,
    opening_on: c.openingOn,
    is_default: c.isDefault,
  };

  // Só uma conta padrão: tira a marca das outras antes (o banco recusaria duas).
  if (c.isDefault) {
    let q = supabase
      .from("accounts")
      .update({ is_default: false })
      .eq("workspace_id", workspace.id)
      .eq("is_default", true);
    if (c.id) q = q.neq("id", c.id);
    const { error } = await q;
    if (error) return dbErrorState(error, "saveConta");
  }

  if (c.id) {
    const { data, error } = await supabase
      .from("accounts")
      .update(row)
      .eq("id", c.id)
      .eq("workspace_id", workspace.id)
      .select("id");
    if (error) return dbErrorState(error, "saveConta");
    if (!data.length) return NOT_FOUND_STATE;
    revalidate();
    return saved("Conta atualizada.");
  }

  const { error } = await supabase.from("accounts").insert({ ...row, workspace_id: workspace.id });
  if (error) return dbErrorState(error, "saveConta");
  revalidate();
  return saved(`Conta “${c.name}” cadastrada.`);
}

export async function setContaArquivada(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ id: uuid, archived: checkbox }).safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;

  const { workspace, supabase } = await requireWorkspace();
  const arquivar = parsed.data.archived;
  const { data, error } = await supabase
    .from("accounts")
    // Arquivada deixa de ser a padrão.
    .update(arquivar ? { archived_at: new Date().toISOString(), is_default: false } : { archived_at: null })
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("id");
  if (error) return dbErrorState(error, "setContaArquivada");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate();
  return saved(arquivar ? "Conta arquivada. O histórico continua no extrato." : "Conta reativada.");
}

/** Conciliação: marca ou desmarca um movimento como conferido no extrato do banco. */
export async function setConferido(formData: FormData): Promise<void> {
  const parsed = conferirSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return;
  const { workspace, supabase } = await requireWorkspace();
  const { error } = await supabase
    .from(TABELA[parsed.data.origem])
    .update({ reconciled_at: parsed.data.conferido ? new Date().toISOString() : null })
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id);
  if (error) dbErrorState(error, "setConferido");
  revalidate();
}

/** Troca a conta de um movimento (ou tira a conta). Mudar de conta desfaz o conferido. */
export async function moverParaConta(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = moverSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return NOT_FOUND_STATE;
  const { workspace, supabase } = await requireWorkspace();
  const { data, error } = await supabase
    .from(TABELA[parsed.data.origem])
    .update({ account_id: parsed.data.accountId, reconciled_at: null })
    .eq("id", parsed.data.id)
    .eq("workspace_id", workspace.id)
    .select("id");
  if (error) return dbErrorState(error, "moverParaConta");
  if (!data.length) return NOT_FOUND_STATE;
  revalidate();
  return saved(parsed.data.accountId ? "Conta trocada." : "Movimento ficou sem conta.");
}
