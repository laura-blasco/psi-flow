import { cents, type Cents } from "@/lib/format/money";

import type { CustosPrevistos, ItemDeCusto } from "./custos";
import { dataNoMes, type LimitesDoMes } from "./mes";

/**
 * Lançamentos avulsos: dinheiro que entrou ou saiu sem paciente, serviço ou atendimento
 * (tabela `cash_entries`). Ex.: "recebi R$ 200 de aluguel de sala", "paguei R$ 80 de material".
 *
 * Regras (líquido, antes de impostos, igual ao resto do financeiro):
 * - ENTRADA soma no PREVISTO do mês da data. Se a data já chegou, conta também como
 *   REALIZADO e RECEBIDO (é dinheiro que entrou). Data futura fica só no previsto.
 *   Nunca fica "a receber": quem lança já recebeu (ou vai receber naquele dia).
 * - SAÍDA soma nos CUSTOS do mês da data, no consultório escolhido ou nos custos gerais.
 *   É gasto fora do previsto: custos fixos cadastrados já entram sozinhos todo mês.
 */

export type Direcao = "in" | "out";

export type LancamentoAvulso = {
  direction: Direcao;
  amount_cents: number;
  /** Dia do calendário ("2026-12-05") no fuso do espaço. */
  occurred_on: string;
  office_id: string | null;
};

export const CATEGORIAS: Record<Direcao, { value: string; label: string }[]> = {
  in: [
    { value: "sala", label: "Aluguel de sala" },
    { value: "atendimento", label: "Atendimento fora da agenda" },
    { value: "reembolso", label: "Reembolso" },
    { value: "outra", label: "Outra entrada" },
  ],
  out: [
    { value: "material", label: "Material" },
    { value: "sala", label: "Sala avulsa" },
    { value: "transporte", label: "Transporte" },
    { value: "formacao", label: "Cursos e supervisão" },
    { value: "outra", label: "Outra saída" },
  ],
};

export function rotuloDaCategoria(direcao: Direcao, categoria: string | null): string | null {
  if (!categoria) return null;
  return CATEGORIAS[direcao].find((c) => c.value === categoria)?.label ?? null;
}

export function categoriaValida(direcao: Direcao, categoria: string | null): boolean {
  return categoria === null || CATEGORIAS[direcao].some((c) => c.value === categoria);
}

export type SaidasDoMes = {
  quantidade: number;
  total: Cents;
  /** Total por consultório (chave null = geral). */
  porConsultorio: Map<string | null, Cents>;
};

export type TotaisAvulsos = { entradas: Cents; saidas: Cents; saldo: Cents };

/** Saídas avulsas cuja data cai no mês. */
export function saidasDoMes(lancamentos: readonly LancamentoAvulso[], limites: LimitesDoMes): SaidasDoMes {
  let quantidade = 0;
  let total = 0;
  const porConsultorio = new Map<string | null, Cents>();
  for (const l of lancamentos) {
    if (l.direction !== "out" || !dataNoMes(l.occurred_on, limites)) continue;
    quantidade += 1;
    total += l.amount_cents;
    porConsultorio.set(l.office_id, cents((porConsultorio.get(l.office_id) ?? 0) + l.amount_cents));
  }
  return { quantidade, total: cents(total), porConsultorio };
}

/** Somas simples do mês, para a lista de lançamentos. */
export function totaisAvulsos(lancamentos: readonly LancamentoAvulso[], limites: LimitesDoMes): TotaisAvulsos {
  let entradas = 0;
  let saidas = 0;
  for (const l of lancamentos) {
    if (!dataNoMes(l.occurred_on, limites)) continue;
    if (l.direction === "in") entradas += l.amount_cents;
    else saidas += l.amount_cents;
  }
  return { entradas: cents(entradas), saidas: cents(saidas), saldo: cents(entradas - saidas) };
}

export const ID_SAIDAS_AVULSAS = "saidas-avulsas";

/**
 * Custos do mês com as saídas avulsas: uma linha "Saídas avulsas" no consultório de cada
 * saída (ou nos gerais). Saída de consultório arquivado vai para os gerais, para o total
 * bater. Os totais (por consultório, gerais e geral) já incluem as saídas.
 */
export function custosComSaidas(custos: CustosPrevistos, saidas: SaidasDoMes): CustosPrevistos {
  if (saidas.quantidade === 0) return custos;
  const item = (valor: Cents): ItemDeCusto => ({
    id: ID_SAIDAS_AVULSAS,
    descricao: "Saídas avulsas",
    valorMensal: valor,
  });
  const conhecidos = new Set(custos.porConsultorio.map((o) => o.consultorioId));

  const porConsultorio = custos.porConsultorio.map((o) => {
    const valor = saidas.porConsultorio.get(o.consultorioId);
    if (!valor) return o;
    return { ...o, itens: [...o.itens, item(valor)], total: cents(o.total + valor) };
  });

  let gerais = 0;
  for (const [id, valor] of saidas.porConsultorio) {
    if (id === null || !conhecidos.has(id)) gerais += valor;
  }
  const geraisCom =
    gerais > 0
      ? { itens: [...custos.gerais.itens, item(cents(gerais))], total: cents(custos.gerais.total + gerais) }
      : custos.gerais;

  return { porConsultorio, gerais: geraisCom, total: cents(custos.total + saidas.total) };
}
