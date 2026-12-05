import "server-only";

import type { LimitesDoMes } from "@/modules/financeiro/mes";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

import type { ServicoParaPlanejar } from "./campos";
import { semSublocacao, servicosComMedias, type ServicoComMedias } from "./servicos";

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/**
 * Serviços ativos com o volume médio e a taxa média dos meses pedidos. A RLS garante o espaço de trabalho.
 * Só colunas de serviço e dinheiro: nada de paciente, título ou observação.
 */
export async function carregarServicosParaPlanejar(
  supabase: Supabase,
  meses: readonly LimitesDoMes[],
): Promise<ServicoParaPlanejar[]> {
  return semSublocacao(await carregarServicosComMedias(supabase, meses));
}

/** Todos os serviços ativos (sublocação inclusive), com médias, duração e encontros. Usado pelo simulador. */
export async function carregarServicosComMedias(
  supabase: Supabase,
  meses: readonly LimitesDoMes[],
): Promise<ServicoComMedias[]> {
  const inicio = meses[0]!.inicio.toISOString();
  const fim = meses[meses.length - 1]!.fim.toISOString();
  const [servicos, atendimentos, pacotes] = await Promise.all([
    supabase
      .from("services")
      .select("id, name, kind, pricing, price_cents, duration_minutes, package_sessions")
      .is("archived_at", null)
      .order("name"),
    supabase
      .from("appointments")
      .select("starts_at, service_id, status, package_id, price_cents, fee_cents")
      .not("service_id", "is", null)
      .gte("starts_at", inicio)
      .lt("starts_at", fim)
      .limit(5000),
    supabase
      .from("packages")
      .select("sold_at, service_id, cancelled_at, price_cents, fee_cents")
      .not("service_id", "is", null)
      .gte("sold_at", inicio)
      .lt("sold_at", fim)
      .limit(2000),
  ]);
  if (servicos.error) throw new Error("Não foi possível carregar os serviços.");
  if (atendimentos.error) throw new Error("Não foi possível carregar os atendimentos do mês.");
  if (pacotes.error) throw new Error("Não foi possível carregar os pacotes do mês.");
  return servicosComMedias(servicos.data, atendimentos.data, pacotes.data, meses);
}
