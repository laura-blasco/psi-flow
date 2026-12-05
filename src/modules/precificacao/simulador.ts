import { z } from "zod";

import { cents, type Cents } from "@/lib/format/money";
import { BPS_100 } from "@/lib/format/percent";

/**
 * Simulador de Hora Clínica.
 *
 * Cruza custos fixos, meta de renda, impostos/taxas e horas disponíveis para responder:
 * 1. Qual o preço mínimo por sessão para pagar as contas e chegar na meta?
 * 2. Quantos atendimentos cabem na agenda?
 * 3. Com o preço que cobro hoje, quantas sessões preciso fazer, e isso cabe?
 *
 * Tudo em inteiros: dinheiro em centavos e percentuais em pontos-base (1% = 100).
 * Impostos e taxas incidem sobre o faturamento bruto (como no Simples Nacional e nas
 * maquininhas). Arredondamos o preço sempre PARA CIMA, para nunca sugerir um valor que
 * fique abaixo da meta por causa de um centavo.
 */

/** Um custo fixo mensal: digitado à mão ou trazido do cadastro de consultórios e custos. */
export type CustoFixo = {
  rotulo: string;
  valorMensal: Cents;
  origem: { tipo: "manual" } | { tipo: "consultorio"; consultorioId: string } | { tipo: "gerais" };
};

export type EntradaSimulador = {
  custosFixos: CustoFixo[];
  /** Quanto quer levar para casa por mês, já livre de custos e impostos. */
  metaRendaMensal: Cents;
  /** Imposto sobre o faturamento (ex.: Simples Nacional). */
  impostoBp: number;
  /** Taxas sobre o faturamento (maquininha, plataforma intermediadora). */
  taxasBp: number;
  /** Custo que só existe quando há sessão (ex.: sala por hora). */
  custoPorSessao: Cents;
  diasPorSemana: number;
  minutosPorDia: number;
  duracaoSessaoMin: number;
  intervaloMin: number;
  /** Semanas trabalhadas no ano, descontando férias e feriados. */
  semanasPorAno: number;
  /** Parte da agenda que vira sessão paga (descontando faltas e horários vagos). */
  ocupacaoBp: number;
  /** Preço que já cobra hoje, para comparar. Opcional. */
  precoAtual?: Cents;
  /**
   * Entradas do mês que não vêm das suas sessões (ex.: sublocação da sala), já
   * líquidas. Abatem os custos fixos antes de calcular o preço. Opcional.
   */
  outrasEntradasMensais?: Cents;
};

const centavos = z
  .number()
  .int("Use centavos inteiros.")
  .nonnegative("O valor não pode ser negativo.")
  .max(100_000_000_00, "Valor alto demais.");

export const entradaSimuladorSchema = z
  .object({
    custosFixos: z
      .array(
        z.object({
          rotulo: z.string().trim().max(80),
          valorMensal: centavos,
          origem: z.discriminatedUnion("tipo", [
            z.object({ tipo: z.literal("manual") }),
            z.object({ tipo: z.literal("consultorio"), consultorioId: z.string().min(1) }),
            z.object({ tipo: z.literal("gerais") }),
          ]),
        }),
      )
      .max(50, "Use no máximo 50 custos."),
    metaRendaMensal: centavos,
    impostoBp: z.number().int().min(0).max(BPS_100, "No máximo 100%."),
    taxasBp: z.number().int().min(0).max(BPS_100, "No máximo 100%."),
    custoPorSessao: centavos,
    diasPorSemana: z.number().int().min(1, "Informe ao menos 1 dia.").max(7, "A semana tem 7 dias."),
    minutosPorDia: z
      .number()
      .int()
      .min(1, "Informe as horas por dia.")
      .max(24 * 60, "O dia tem 24 horas."),
    duracaoSessaoMin: z
      .number()
      .int()
      .min(10, "Sessão de pelo menos 10 minutos.")
      .max(600, "Sessão de no máximo 10 horas."),
    intervaloMin: z.number().int().min(0).max(240, "Intervalo de no máximo 4 horas."),
    semanasPorAno: z.number().int().min(1, "Informe ao menos 1 semana.").max(52, "O ano tem 52 semanas."),
    ocupacaoBp: z.number().int().min(1, "A ocupação precisa ser maior que zero.").max(BPS_100, "No máximo 100%."),
    precoAtual: centavos.optional(),
    outrasEntradasMensais: centavos.optional(),
  })
  .refine((e) => e.impostoBp + e.taxasBp < BPS_100, {
    message: "Impostos e taxas somados precisam ficar abaixo de 100%.",
    path: ["taxasBp"],
  })
  .refine((e) => e.duracaoSessaoMin <= e.minutosPorDia, {
    message: "A sessão não cabe nas horas do dia.",
    path: ["duracaoSessaoMin"],
  });

export type Capacidade = {
  sessoesPorDia: number;
  sessoesPorSemana: number;
  /** Quantas sessões cabem na agenda num mês médio. */
  sessoesNaAgendaMes: number;
  /** Quantas, descontada a ocupação, devem de fato acontecer e ser pagas. */
  sessoesRealizadasMes: number;
};

export type ComposicaoSessao = {
  preco: Cents;
  imposto: Cents;
  taxas: Cents;
  custoPorSessao: Cents;
  custosFixos: Cents;
  renda: Cents;
};

export type ComparacaoPrecoAtual = {
  preco: Cents;
  /** Sessões por mês para cobrir só os custos. null = o preço nem paga o custo de cada sessão. */
  sessoesEquilibrio: number | null;
  /** Sessões por mês para chegar na meta. null = impossível com esse preço. */
  sessoesParaMeta: number | null;
  cabeNaAgenda: boolean;
  /** Renda que sobra por mês fazendo as sessões realizadas a esse preço (pode ser negativa). */
  rendaNaOcupacao: Cents;
};

export type ResultadoSimulador = {
  custosFixosMes: Cents;
  /** Sublocação e outras entradas que abatem os custos. */
  outrasEntradasMes: Cents;
  /** Custos fixos que as sessões precisam pagar (nunca negativo). */
  custosACobrir: Cents;
  deducoesBp: number;
  capacidade: Capacidade;
  /** Preço que só paga as contas (renda zero). */
  precoEquilibrio: Cents;
  /** Preço que paga as contas e entrega a meta de renda. */
  precoMinimo: Cents;
  composicao: ComposicaoSessao;
  precoAtual?: ComparacaoPrecoAtual;
};

export type ErroSimulador = { tipo: "agenda-vazia" };

export function somarCustos(custos: readonly Pick<CustoFixo, "valorMensal">[]): Cents {
  return cents(custos.reduce((total, c) => total + c.valorMensal, 0));
}

export function calcularCapacidade(
  e: Pick<
    EntradaSimulador,
    "diasPorSemana" | "minutosPorDia" | "duracaoSessaoMin" | "intervaloMin" | "semanasPorAno" | "ocupacaoBp"
  >,
): Capacidade {
  // A última sessão do dia não precisa de intervalo depois dela.
  const sessoesPorDia = Math.floor((e.minutosPorDia + e.intervaloMin) / (e.duracaoSessaoMin + e.intervaloMin));
  const sessoesPorSemana = sessoesPorDia * e.diasPorSemana;
  const sessoesNaAgendaMes = Math.floor((sessoesPorSemana * e.semanasPorAno) / 12);
  const sessoesRealizadasMes = Math.floor((sessoesNaAgendaMes * e.ocupacaoBp) / BPS_100);
  return { sessoesPorDia, sessoesPorSemana, sessoesNaAgendaMes, sessoesRealizadasMes };
}

/** Divisão inteira arredondando para cima (só para positivos). */
function ceilDiv(a: number, b: number): number {
  return Math.floor((a + b - 1) / b);
}

/**
 * Menor preço p tal que n·p·(1 − d) − n·variável ≥ alvo.
 * p = ⌈(alvo + n·variável) / (n·(1 − d))⌉
 */
export function precoParaAlvo(alvo: Cents, sessoes: number, custoPorSessao: Cents, deducoesBp: number): Cents {
  if (sessoes <= 0) throw new RangeError("É preciso ao menos uma sessão por mês.");
  if (deducoesBp >= BPS_100) throw new RangeError("Deduções precisam ficar abaixo de 100%.");
  const numerador = (alvo + sessoes * custoPorSessao) * BPS_100;
  const denominador = sessoes * (BPS_100 - deducoesBp);
  return cents(ceilDiv(numerador, denominador));
}

/** Quanto sobra no mês fazendo `sessoes` a `preco`, depois de impostos, taxas e custos. */
export function rendaMensal(
  preco: Cents,
  sessoes: number,
  e: Pick<EntradaSimulador, "impostoBp" | "taxasBp" | "custoPorSessao">,
  custosFixosMes: Cents,
): Cents {
  const faturamento = preco * sessoes;
  const imposto = Math.round((faturamento * e.impostoBp) / BPS_100);
  const taxas = Math.round((faturamento * e.taxasBp) / BPS_100);
  return cents(faturamento - imposto - taxas - e.custoPorSessao * sessoes - custosFixosMes);
}

/** Menor número de sessões que leva a renda ao alvo; null se cada sessão não deixa margem. */
export function sessoesParaAlvo(alvo: Cents, preco: Cents, custoPorSessao: Cents, deducoesBp: number): number | null {
  // Margem por sessão, em centavos × pontos-base, para não perder precisão.
  const margem = preco * (BPS_100 - deducoesBp) - custoPorSessao * BPS_100;
  if (margem <= 0) return alvo <= 0 ? 0 : null;
  return ceilDiv(alvo * BPS_100, margem);
}

function composicao(preco: Cents, sessoes: number, e: EntradaSimulador, custosFixosMes: Cents): ComposicaoSessao {
  const imposto = cents(Math.round((preco * e.impostoBp) / BPS_100));
  const taxas = cents(Math.round((preco * e.taxasBp) / BPS_100));
  const custosFixos = cents(Math.round(custosFixosMes / sessoes));
  const renda = cents(preco - imposto - taxas - e.custoPorSessao - custosFixos);
  return { preco, imposto, taxas, custoPorSessao: e.custoPorSessao, custosFixos, renda };
}

export function simular(
  e: EntradaSimulador,
): { ok: true; resultado: ResultadoSimulador } | { ok: false; erro: ErroSimulador } {
  const custosFixosMes = somarCustos(e.custosFixos);
  const outrasEntradasMes = cents(e.outrasEntradasMensais ?? 0);
  // A sublocação paga parte das contas (e, se sobrar, parte da meta).
  const custosACobrir = cents(Math.max(0, custosFixosMes - outrasEntradasMes));
  const alvoMeta = cents(Math.max(0, custosFixosMes + e.metaRendaMensal - outrasEntradasMes));
  const deducoesBp = e.impostoBp + e.taxasBp;
  const capacidade = calcularCapacidade(e);
  const n = capacidade.sessoesRealizadasMes;
  if (n <= 0) return { ok: false, erro: { tipo: "agenda-vazia" } };

  const precoEquilibrio = precoParaAlvo(custosACobrir, n, e.custoPorSessao, deducoesBp);
  const precoMinimo = precoParaAlvo(alvoMeta, n, e.custoPorSessao, deducoesBp);

  const resultado: ResultadoSimulador = {
    custosFixosMes,
    outrasEntradasMes,
    custosACobrir,
    deducoesBp,
    capacidade,
    precoEquilibrio,
    precoMinimo,
    composicao: composicao(precoMinimo, n, e, custosACobrir),
  };

  if (e.precoAtual !== undefined && e.precoAtual > 0) {
    const sessoesParaMeta = sessoesParaAlvo(alvoMeta, e.precoAtual, e.custoPorSessao, deducoesBp);
    resultado.precoAtual = {
      preco: e.precoAtual,
      sessoesEquilibrio: sessoesParaAlvo(custosACobrir, e.precoAtual, e.custoPorSessao, deducoesBp),
      sessoesParaMeta,
      cabeNaAgenda: sessoesParaMeta !== null && sessoesParaMeta <= n,
      rendaNaOcupacao: rendaMensal(e.precoAtual, n, e, cents(custosFixosMes - outrasEntradasMes)),
    };
  }

  return { ok: true, resultado };
}
