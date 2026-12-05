import { BPS_100 } from "@/lib/format/percent";
import { hourlyPrice, type ServiceKind, type ServicePricing } from "@/modules/servicos/cobranca";

import { noMes, type LimitesDoMes } from "@/modules/financeiro/mes";

import type { ServicoParaPlanejar } from "./campos";

/**
 * Junta o cadastro de serviços com o que os últimos meses tiveram de cada um. Função pura.
 *
 * - Período: o mês atual e os dois anteriores, mas só a partir do primeiro mês com algum
 *   atendimento ou pacote (quem começou a usar o Sincro há um mês não fica com média baixa).
 * - Por sessão e por hora: a unidade é o atendimento. Contam os agendados e realizados
 *   (mesma regra do "previsto" do Financeiro), fora os cobertos por pacote.
 * - Pacote: a unidade é o pacote vendido. Contam os vendidos e não cancelados.
 * - Volume por mês: total ÷ meses do período, arredondado; quem teve algum fica com pelo menos 1.
 * - Taxa média: soma das taxas sobre a soma dos valores dessas mesmas linhas.
 * `servicosComMedias` devolve todos os tipos (o simulador também usa a sublocação);
 * `servicosParaPlanejar` deixa a sublocação fora: não é um serviço que um investimento valoriza.
 */

export type ServicoDoCadastro = {
  id: string;
  name: string;
  kind: ServiceKind;
  pricing: ServicePricing;
  price_cents: number;
  duration_minutes: number;
  package_sessions?: number | null;
};

/** O serviço com as médias e o que mais o simulador precisa (tipo, duração e encontros). */
export type ServicoComMedias = ServicoParaPlanejar & {
  tipo: ServiceKind;
  duracaoMin: number;
  /** 1 por atendimento; no pacote, quantos encontros ele tem. */
  encontrosPorUnidade: number;
};

export type AtendimentoDoServico = {
  starts_at: string;
  service_id: string | null;
  status: "scheduled" | "done" | "no_show" | "cancelled";
  package_id: string | null;
  price_cents: number;
  fee_cents: number;
};

export type PacoteDoServico = {
  sold_at: string;
  service_id: string | null;
  cancelled_at: string | null;
  price_cents: number;
  fee_cents: number;
};

export function servicosParaPlanejar(
  servicos: readonly ServicoDoCadastro[],
  atendimentos: readonly AtendimentoDoServico[],
  pacotes: readonly PacoteDoServico[],
  /** Meses do período, do mais antigo ao atual. */
  meses: readonly LimitesDoMes[],
): ServicoParaPlanejar[] {
  return semSublocacao(servicosComMedias(servicos, atendimentos, pacotes, meses));
}

/** Tira a sublocação e os campos que só o simulador usa. */
export function semSublocacao(lista: readonly ServicoComMedias[]): ServicoParaPlanejar[] {
  return lista
    .filter((s) => s.tipo === "session")
    .map((s) => ({
      id: s.id,
      nome: s.nome,
      unidade: s.unidade,
      precoUnidade: s.precoUnidade,
      volumeDoMes: s.volumeDoMes,
      volumeNoPeriodo: s.volumeNoPeriodo,
      mesesNoPeriodo: s.mesesNoPeriodo,
      taxaMediaBp: s.taxaMediaBp,
    }));
}

export function servicosComMedias(
  servicos: readonly ServicoDoCadastro[],
  atendimentos: readonly AtendimentoDoServico[],
  pacotes: readonly PacoteDoServico[],
  /** Meses do período, do mais antigo ao atual. */
  meses: readonly LimitesDoMes[],
): ServicoComMedias[] {
  // Primeiro mês do período com algum movimento (de qualquer serviço).
  const indiceDoMes = (iso: string) => meses.findIndex((m) => noMes(iso, m));
  let primeiro = meses.length - 1;
  for (const iso of [...atendimentos.map((a) => a.starts_at), ...pacotes.map((p) => p.sold_at)]) {
    const i = indiceDoMes(iso);
    if (i >= 0 && i < primeiro) primeiro = i;
  }
  const mesesNoPeriodo = Math.max(1, meses.length - primeiro);

  const porServico = new Map<string, { n: number; preco: number; taxa: number }>();
  const somar = (id: string | null, preco: number, taxa: number) => {
    if (!id) return;
    const s = porServico.get(id) ?? { n: 0, preco: 0, taxa: 0 };
    porServico.set(id, { n: s.n + 1, preco: s.preco + preco, taxa: s.taxa + taxa });
  };

  const pacotesPorServico = new Set(servicos.filter((s) => s.pricing === "package").map((s) => s.id));
  for (const a of atendimentos) {
    if (a.package_id || (a.status !== "scheduled" && a.status !== "done")) continue;
    if (a.service_id && pacotesPorServico.has(a.service_id)) continue;
    somar(a.service_id, a.price_cents, a.fee_cents);
  }
  for (const p of pacotes) {
    if (p.cancelled_at) continue;
    somar(p.service_id, p.price_cents, p.fee_cents);
  }

  return servicos.map((s) => {
    const m = porServico.get(s.id);
    const total = m?.n ?? 0;
    return {
      id: s.id,
      nome: s.name,
      unidade: s.pricing === "package" ? "pacote" : "atendimento",
      precoUnidade: s.pricing === "per_hour" ? hourlyPrice(s.price_cents, s.duration_minutes) : s.price_cents,
      volumeNoPeriodo: total,
      mesesNoPeriodo,
      volumeDoMes: total > 0 ? Math.max(1, Math.round(total / mesesNoPeriodo)) : 0,
      taxaMediaBp: m && m.preco > 0 ? Math.min(BPS_100 - 1, Math.round((m.taxa * BPS_100) / m.preco)) : 0,
      tipo: s.kind,
      duracaoMin: s.duration_minutes,
      encontrosPorUnidade: s.pricing === "package" ? Math.max(1, s.package_sessions ?? 1) : 1,
    } satisfies ServicoComMedias;
  });
}
