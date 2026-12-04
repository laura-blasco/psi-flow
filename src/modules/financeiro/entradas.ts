import { cents, type Cents } from "@/lib/format/money";

import { noMes, type LimitesDoMes } from "./mes";

/**
 * Entradas do mês, calculadas a partir dos atendimentos (tabela `appointments`, etapa 2).
 * O tipo de entrada é mínimo de propósito: só as colunas que o financeiro lê.
 *
 * Regras:
 * - PREVISTO: atendimentos do mês (pela data da sessão) agendados ou realizados.
 *   Faltas e cancelamentos não entram, a não ser que tenham sido pagos.
 * - REALIZADO: atendimentos do mês marcados como realizados.
 * - RECEBIDO: o que foi marcado como pago dentro do mês (pela data do pagamento),
 *   seja qual for o mês da sessão. É o dinheiro que entrou de fato.
 * - A RECEBER: realizados no mês que ainda não foram pagos.
 * Valores líquidos já descontam a taxa do canal (plataforma, plano, maquininha).
 */

export type StatusAtendimento = "scheduled" | "done" | "no_show" | "cancelled";

export type AtendimentoDoResumo = {
  status: StatusAtendimento;
  starts_at: string;
  office_id: string | null;
  price_cents: number;
  fee_cents: number;
  net_cents: number;
  paid_at: string | null;
};

export type Totais = {
  quantidade: number;
  bruto: Cents;
  taxas: Cents;
  liquido: Cents;
};

export type EntradasDoMes = {
  previsto: Totais;
  realizado: Totais;
  recebido: Totais;
  aReceber: Totais;
  faltas: number;
  cancelados: number;
  /** Líquido previsto por consultório (chave null = sem consultório). */
  previstoPorConsultorio: Map<string | null, Cents>;
};

const ZERO: Totais = { quantidade: 0, bruto: cents(0), taxas: cents(0), liquido: cents(0) };

function somar(t: Totais, a: AtendimentoDoResumo): Totais {
  return {
    quantidade: t.quantidade + 1,
    bruto: cents(t.bruto + a.price_cents),
    taxas: cents(t.taxas + a.fee_cents),
    liquido: cents(t.liquido + a.net_cents),
  };
}

/**
 * Recebe os atendimentos que tocam o mês: os com sessão no mês OU pagos no mês.
 * Cada regra confere a própria data, então não há problema em passar a mais.
 */
export function entradasDoMes(atendimentos: readonly AtendimentoDoResumo[], limites: LimitesDoMes): EntradasDoMes {
  let previsto = ZERO;
  let realizado = ZERO;
  let recebido = ZERO;
  let aReceber = ZERO;
  let faltas = 0;
  let cancelados = 0;
  const previstoPorConsultorio = new Map<string | null, Cents>();

  for (const a of atendimentos) {
    const pago = a.paid_at !== null;

    if (pago && noMes(a.paid_at, limites)) recebido = somar(recebido, a);
    if (!noMes(a.starts_at, limites)) continue;

    if (a.status === "no_show") faltas += 1;
    if (a.status === "cancelled") cancelados += 1;

    const conta = a.status === "scheduled" || a.status === "done" || pago;
    if (conta) {
      previsto = somar(previsto, a);
      previstoPorConsultorio.set(a.office_id, cents((previstoPorConsultorio.get(a.office_id) ?? 0) + a.net_cents));
    }
    if (a.status === "done") {
      realizado = somar(realizado, a);
      if (!pago) aReceber = somar(aReceber, a);
    }
  }

  return { previsto, realizado, recebido, aReceber, faltas, cancelados, previstoPorConsultorio };
}
