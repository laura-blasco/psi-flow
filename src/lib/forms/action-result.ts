import "server-only";

import type { PostgrestError } from "@supabase/supabase-js";

import type { FormState } from "./form-state";

/**
 * Traduz um erro do banco em mensagem para a tela, sem expor detalhes internos.
 * Só o código do erro vai para o log: nunca valores, que podem ser dados de paciente.
 */
export function dbErrorState(error: PostgrestError, context: string): FormState {
  console.error(`[${context}] falha no banco`, { code: error.code });
  if (error.code === "23514" || error.code === "22001") {
    return { error: "Algum campo tem um valor que não é aceito. Revise e tente de novo." };
  }
  if (error.code === "42501") {
    return { error: "Você não tem permissão para esta alteração." };
  }
  return { error: "Não foi possível salvar agora. Tente novamente em instantes." };
}

export const NOT_FOUND_STATE: FormState = { error: "Registro não encontrado. Atualize a página." };

export function saved(message = "Salvo."): FormState {
  return { savedAt: Date.now(), message };
}
