import "server-only";

import { createClient } from "@supabase/supabase-js";

import { publicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Cliente com a chave secreta: IGNORA o RLS. Use só onde não há alternativa
 * (hoje: tokens de agendas externas, que o cliente nunca pode ler) e sempre
 * filtre por workspace_id/user_id explicitamente. Nunca exporte para o navegador.
 */
export function createSupabaseAdminClient(secretKey: string) {
  return createClient<Database>(publicEnv().NEXT_PUBLIC_SUPABASE_URL, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
