import { cents, type Cents } from "@/lib/format/money";

import type { LancamentoAvulso } from "./lancamentos";
import { dataNoMes, noMes, type LimitesDoMes } from "./mes";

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
 *
 * Pacotes e sublocação (tudo é entrada):
 * - PACOTE contratado é UMA entrada, na data da venda, com o valor fechado. Conta como
 *   "realizado" (a venda aconteceu); sem pagamento, fica "a receber". Cancelado só conta
 *   se foi pago. As consultas que usam o pacote têm valor zero e NÃO entram nos totais
 *   (só em `sessoesDePacote`), para o dinheiro não ser contado duas vezes.
 * - SUBLOCAÇÃO de sala é um atendimento sem paciente (kind = room_rental): segue as
 *   mesmas regras de status e entra no consultório sublocado, ajudando a pagá-lo.
 *
 * Lançamentos avulsos (entradas sem paciente, serviço ou atendimento; ver lancamentos.ts):
 * - ENTRADA avulsa entra no previsto do mês da data, sem taxa. Com a data já chegada,
 *   conta como realizada e recebida. Nunca fica "a receber". Saídas não entram aqui:
 *   somam nos custos (custosComSaidas).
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
  /** Atendimento ou sublocação. Ausente = atendimento. */
  kind?: TipoDeServico;
  /** Consulta coberta por pacote: valor zero, o dinheiro está no pacote. */
  package_id?: string | null;
};

export type TipoDeServico = "session" | "room_rental";

/** Pacote contratado que toca o mês (vendido ou pago no mês). */
export type PacoteDoResumo = {
  kind: TipoDeServico;
  sold_at: string;
  office_id: string | null;
  price_cents: number;
  fee_cents: number;
  net_cents: number;
  paid_at: string | null;
  cancelled_at: string | null;
};

/** De onde vem o dinheiro previsto no mês (líquido). */
export type OrigemDaEntrada = "atendimentos" | "pacotes" | "sublocacao" | "avulsos";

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
  /** Líquido previsto por origem: atendimentos, pacotes, sublocação e lançamentos avulsos. */
  previstoPorOrigem: Record<OrigemDaEntrada, Cents>;
  /** Consultas do mês cobertas por pacote (não canceladas). Não somam dinheiro. */
  sessoesDePacote: number;
};

/** Forma comum que as regras leem: atendimento ou pacote. */
type Lancamento = {
  status: StatusAtendimento;
  data: string;
  office_id: string | null;
  price_cents: number;
  fee_cents: number;
  net_cents: number;
  paid_at: string | null;
  origem: OrigemDaEntrada;
  pacote: boolean;
};

function deAtendimento(a: AtendimentoDoResumo): Lancamento {
  return {
    status: a.status,
    data: a.starts_at,
    office_id: a.office_id,
    price_cents: a.price_cents,
    fee_cents: a.fee_cents,
    net_cents: a.net_cents,
    paid_at: a.paid_at,
    origem: a.kind === "room_rental" ? "sublocacao" : "atendimentos",
    pacote: false,
  };
}

function dePacote(p: PacoteDoResumo): Lancamento {
  return {
    // A venda já aconteceu: realizada; cancelada sai do previsto (a não ser que paga).
    status: p.cancelled_at ? "cancelled" : "done",
    data: p.sold_at,
    office_id: p.office_id,
    price_cents: p.price_cents,
    fee_cents: p.fee_cents,
    net_cents: p.net_cents,
    paid_at: p.paid_at,
    origem: p.kind === "room_rental" ? "sublocacao" : "pacotes",
    pacote: true,
  };
}

const ZERO: Totais = { quantidade: 0, bruto: cents(0), taxas: cents(0), liquido: cents(0) };

function somar(t: Totais, a: Lancamento): Totais {
  return {
    quantidade: t.quantidade + 1,
    bruto: cents(t.bruto + a.price_cents),
    taxas: cents(t.taxas + a.fee_cents),
    liquido: cents(t.liquido + a.net_cents),
  };
}

/**
 * Recebe os atendimentos que tocam o mês (sessão no mês OU pagos no mês) e os pacotes
 * que tocam o mês (vendidos OU pagos no mês). Cada regra confere a própria data, então
 * não há problema em passar a mais.
 */
export function entradasDoMes(
  atendimentos: readonly AtendimentoDoResumo[],
  limites: LimitesDoMes,
  pacotes: readonly PacoteDoResumo[] = [],
  avulsos: { lancamentos: readonly LancamentoAvulso[]; hoje: string } = { lancamentos: [], hoje: "" },
): EntradasDoMes {
  let previsto = ZERO;
  let realizado = ZERO;
  let recebido = ZERO;
  let aReceber = ZERO;
  let faltas = 0;
  let cancelados = 0;
  let sessoesDePacote = 0;
  const previstoPorConsultorio = new Map<string | null, Cents>();
  const previstoPorOrigem: Record<OrigemDaEntrada, Cents> = {
    atendimentos: cents(0),
    pacotes: cents(0),
    sublocacao: cents(0),
    avulsos: cents(0),
  };

  const lancamentos: Lancamento[] = [];
  for (const a of atendimentos) {
    if (a.package_id) {
      // Coberta por pacote: conta a sessão, não o dinheiro (que está no pacote).
      if (noMes(a.starts_at, limites) && a.status !== "cancelled") sessoesDePacote += 1;
      if (a.status === "no_show" && noMes(a.starts_at, limites)) faltas += 1;
      if (a.status === "cancelled" && noMes(a.starts_at, limites)) cancelados += 1;
      continue;
    }
    lancamentos.push(deAtendimento(a));
  }
  for (const p of pacotes) lancamentos.push(dePacote(p));

  for (const a of lancamentos) {
    const pago = a.paid_at !== null;

    if (pago && noMes(a.paid_at, limites)) recebido = somar(recebido, a);
    if (!noMes(a.data, limites)) continue;

    // Faltas e cancelamentos são de consultas; pacote cancelado não entra na conta.
    if (!a.pacote && a.status === "no_show") faltas += 1;
    if (!a.pacote && a.status === "cancelled") cancelados += 1;

    const conta = a.status === "scheduled" || a.status === "done" || pago;
    if (conta) {
      previsto = somar(previsto, a);
      previstoPorConsultorio.set(a.office_id, cents((previstoPorConsultorio.get(a.office_id) ?? 0) + a.net_cents));
      previstoPorOrigem[a.origem] = cents(previstoPorOrigem[a.origem] + a.net_cents);
    }
    if (a.status === "done") {
      realizado = somar(realizado, a);
      if (!pago) aReceber = somar(aReceber, a);
    }
  }

  for (const l of avulsos.lancamentos) {
    if (l.direction !== "in" || !dataNoMes(l.occurred_on, limites)) continue;
    const a: Lancamento = {
      status: "done",
      data: l.occurred_on,
      office_id: l.office_id,
      price_cents: l.amount_cents,
      fee_cents: 0,
      net_cents: l.amount_cents,
      paid_at: l.occurred_on,
      origem: "avulsos",
      pacote: false,
    };
    previsto = somar(previsto, a);
    previstoPorConsultorio.set(a.office_id, cents((previstoPorConsultorio.get(a.office_id) ?? 0) + a.net_cents));
    previstoPorOrigem.avulsos = cents(previstoPorOrigem.avulsos + a.net_cents);
    // Data já chegou: o dinheiro entrou.
    if (l.occurred_on <= avulsos.hoje) {
      realizado = somar(realizado, a);
      recebido = somar(recebido, a);
    }
  }

  return {
    previsto,
    realizado,
    recebido,
    aReceber,
    faltas,
    cancelados,
    previstoPorConsultorio,
    previstoPorOrigem,
    sessoesDePacote,
  };
}
