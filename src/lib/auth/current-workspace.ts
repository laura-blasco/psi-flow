import "server-only";

import { cache } from "react";

import { DEFAULT_TIMEZONE } from "@/lib/format/date";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { requireUser } from "./current-user";

export type CurrentWorkspace = { id: string; name: string; timezone: string };

/**
 * Espaço de trabalho ativo da usuária logada (hoje, o único dela).
 * O banco continua sendo a barreira real: RLS confere a participação em cada
 * leitura e escrita; isto só diz em qual espaço gravar.
 */
export const requireWorkspace = cache(async () => {
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("workspace_members")
    .select("workspace:workspaces!inner(id, name, timezone, deleted_at)")
    .eq("user_id", user.id)
    .is("workspace.deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error || !data?.workspace) {
    throw new Error("Espaço de trabalho não encontrado para a usuária logada.");
  }

  const workspace: CurrentWorkspace = {
    id: data.workspace.id,
    name: data.workspace.name,
    timezone: data.workspace.timezone || DEFAULT_TIMEZONE,
  };
  return { user, workspace, supabase };
});
