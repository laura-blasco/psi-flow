import "server-only";

import type { createSupabaseServerClient } from "@/lib/supabase/server";

import { custosPrevistos, type CustosPrevistos } from "./custos";
import type { AtendimentoDoResumo, PacoteDoResumo } from "./entradas";
import type { LimitesDoMes } from "./mes";

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/**
 * Lê consultórios e custos ativos do espaço (a RLS garante o espaço) e monta os custos
 * previstos do mês. Mesma regra da tela de cadastro, para os totais baterem.
 */
export async function carregarCustosPrevistos(supabase: Supabase): Promise<CustosPrevistos> {
  const [offices, costs] = await Promise.all([
    supabase.from("offices").select("id, name, kind, hourly_rate_cents").is("archived_at", null).order("name"),
    supabase
      .from("costs")
      .select("id, office_id, description, amount_cents, recurrence")
      .is("archived_at", null)
      .order("description"),
  ]);
  if (offices.error) throw new Error("Não foi possível carregar os consultórios.");
  if (costs.error) throw new Error("Não foi possível carregar os custos.");
  return custosPrevistos(offices.data, costs.data);
}

export type SugestoesDoSimulador = {
  custoPorSessao: { rotulo: string; centavos: number }[];
  taxas: { rotulo: string; bps: number }[];
  /** Sublocação líquida prevista no mês atual (atendimentos e pacotes de sublocação). */
  sublocacaoDoMes: number;
  /** Entradas avulsas lançadas no mês atual (líquidas). */
  avulsasDoMes?: number;
};

/** Valores do cadastro que podem preencher o simulador com um toque. */
export async function carregarSugestoesDoSimulador(supabase: Supabase): Promise<SugestoesDoSimulador> {
  const [offices, channels] = await Promise.all([
    supabase
      .from("offices")
      .select("name, hourly_rate_cents")
      .is("archived_at", null)
      .not("hourly_rate_cents", "is", null)
      .order("name"),
    supabase.from("channels").select("name, fee_bps, fee_fixed_cents").is("archived_at", null).order("name"),
  ]);
  const custoPorSessao: SugestoesDoSimulador["custoPorSessao"] = [];
  for (const o of offices.data ?? []) {
    if (o.hourly_rate_cents) custoPorSessao.push({ rotulo: `Hora em ${o.name}`, centavos: o.hourly_rate_cents });
  }
  for (const c of channels.data ?? []) {
    if (c.fee_fixed_cents > 0) custoPorSessao.push({ rotulo: `Taxa fixa de ${c.name}`, centavos: c.fee_fixed_cents });
  }
  const taxas = (channels.data ?? []).filter((c) => c.fee_bps > 0).map((c) => ({ rotulo: c.name, bps: c.fee_bps }));
  return { custoPorSessao, taxas, sublocacaoDoMes: 0 };
}

/**
 * Atendimentos que tocam o mês: com sessão no mês ou pagos no mês. Só as colunas de
 * dinheiro e status: nada de paciente, título ou observação chega ao financeiro.
 */
export async function carregarEntradasDoMes(supabase: Supabase, limites: LimitesDoMes): Promise<AtendimentoDoResumo[]> {
  const inicio = limites.inicio.toISOString();
  const fim = limites.fim.toISOString();
  const { data, error } = await supabase
    .from("appointments")
    .select("status, starts_at, office_id, price_cents, fee_cents, net_cents, paid_at, kind, package_id")
    .or(`and(starts_at.gte."${inicio}",starts_at.lt."${fim}"),and(paid_at.gte."${inicio}",paid_at.lt."${fim}")`)
    .limit(5000);
  if (error) throw new Error("Não foi possível carregar os atendimentos do mês.");
  // net_cents é coluna gerada (price − fee); o tipo gerado a marca como anulável.
  return data.map((a) => ({ ...a, net_cents: a.net_cents ?? a.price_cents - a.fee_cents }));
}

/**
 * Pacotes que tocam o mês: vendidos ou pagos no mês. Só colunas de dinheiro e datas:
 * nada de paciente ou nome de quem contratou chega ao financeiro.
 */
export async function carregarPacotesDoMes(supabase: Supabase, limites: LimitesDoMes): Promise<PacoteDoResumo[]> {
  const inicio = limites.inicio.toISOString();
  const fim = limites.fim.toISOString();
  const { data, error } = await supabase
    .from("packages")
    .select("kind, sold_at, office_id, price_cents, fee_cents, net_cents, paid_at, cancelled_at")
    .or(`and(sold_at.gte."${inicio}",sold_at.lt."${fim}"),and(paid_at.gte."${inicio}",paid_at.lt."${fim}")`)
    .limit(2000);
  if (error) throw new Error("Não foi possível carregar os pacotes do mês.");
  return data.map((p) => ({ ...p, net_cents: p.net_cents ?? p.price_cents - p.fee_cents }));
}

export type LancamentoDaLista = {
  id: string;
  direction: "in" | "out";
  amount_cents: number;
  occurred_on: string;
  category: string | null;
  description: string | null;
  office_id: string | null;
  account_id: string | null;
  reconciled_at: string | null;
};

/** Lançamentos avulsos com data no mês, do mais recente para o mais antigo. */
export async function carregarLancamentosDoMes(
  supabase: Supabase,
  limites: LimitesDoMes,
): Promise<LancamentoDaLista[]> {
  const { data, error } = await supabase
    .from("cash_entries")
    .select("id, direction, amount_cents, occurred_on, category, description, office_id, account_id, reconciled_at")
    .gte("occurred_on", limites.primeiroDia)
    .lt("occurred_on", limites.primeiroDiaSeguinte)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) throw new Error("Não foi possível carregar os lançamentos do mês.");
  return data.map((l) => ({ ...l, direction: l.direction === "out" ? "out" : "in" }));
}
