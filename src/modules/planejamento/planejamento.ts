import { z } from "zod";

import { cents, type Cents } from "@/lib/format/money";
import { BPS_100 } from "@/lib/format/percent";
import { somarMeses, type Mes } from "@/modules/financeiro/mes";
import { precoParaAlvo, rendaMensal, sessoesParaAlvo } from "@/modules/precificacao/simulador";

/**
 * Planejar um investimento (testes novos, curso, equipamento, móveis...).
 *
 * Responde três perguntas, cada uma sozinha, para a pessoa comparar os caminhos:
 * 1. Só com o que já sobra por mês, em quanto tempo isso se paga?
 * 2. Quanto reajustar o preço de um serviço para pagar no prazo que ela quer?
 * 3. Quantos atendimentos a mais desse serviço por mês pagam no mesmo prazo?
 * E, se ela digitar um novo preço que pensa cobrar, em quanto tempo ele paga.
 *
 * Usa as mesmas contas do simulador de hora clínica (precoParaAlvo, sessoesParaAlvo,
 * rendaMensal), para os dois nunca discordarem. Dinheiro em centavos, percentuais em
 * pontos-base. Sem juros: o parcelamento muda quanto sai por mês, não o total a pagar.
 *
 * "Custos que vêm junto" entram em todos os caminhos: o custo de cada aplicação
 * (ex.: folha de resposta do teste) vale para todas as vezes que o serviço é feito,
 * e o custo mensal (ex.: assinatura da plataforma de correção) sai todo mês.
 */

export type EntradaPlanejamento = {
  /** Quanto custa o investimento, no total. */
  valorTotal: Cents;
  /** Em quantas vezes vai pagar (1 = à vista). */
  parcelas: number;
  /** Gasto que se repete a cada vez que o serviço é feito com o item novo. */
  custoPorAplicacao: Cents;
  /** Gasto novo que sai todo mês por causa do item (assinatura, manutenção). */
  custoMensal: Cents;
  /** Preço atual de uma unidade do serviço (sessão ou pacote). */
  precoUnidade: Cents;
  /** Quantas unidades desse serviço por mês hoje. */
  volumeMensal: number;
  /** Imposto + taxa do canal sobre o preço. */
  deducoesBp: number;
  /** Quanto sobra por mês hoje, depois dos custos (pode ser negativo). */
  sobraMensal: Cents;
  /** Em quantos meses quer que o investimento se pague. */
  prazoMeses: number;
  /** Preço novo que pensa cobrar. Opcional. */
  novoPreco?: Cents;
};

const centavos = z
  .number()
  .int("Use centavos inteiros.")
  .nonnegative("O valor não pode ser negativo.")
  .max(10_000_000_00, "Valor alto demais.");

export const entradaPlanejamentoSchema = z.object({
  valorTotal: centavos.min(1, "Informe quanto custa."),
  parcelas: z.number().int().min(1, "Pelo menos 1 vez.").max(60, "No máximo 60 vezes."),
  custoPorAplicacao: centavos,
  custoMensal: centavos,
  precoUnidade: centavos.min(1, "Informe o preço do serviço."),
  volumeMensal: z.number().int().min(0, "Não pode ser negativo.").max(2000, "Número alto demais."),
  deducoesBp: z
    .number()
    .int()
    .min(0)
    .max(BPS_100 - 1, "Precisa ficar abaixo de 100%."),
  sobraMensal: z.number().int().min(-10_000_000_00).max(10_000_000_00, "Valor alto demais."),
  prazoMeses: z.number().int().min(1, "Pelo menos 1 mês.").max(120, "No máximo 120 meses."),
  novoPreco: centavos.optional(),
});

export type CaminhoSobra = {
  /** O que sobra por mês para pagar o investimento, já sem os custos que vêm junto. */
  ganhoMensal: Cents;
  /** Meses para pagar. null = não sobra nada para isso hoje. */
  meses: number | null;
  /** A parcela cabe no que sobra? Só importa quando parcelado. */
  parcelaCabe: boolean;
};

export type CaminhoReajuste = {
  /** Quanto a mais por unidade. null = sem volume, reajuste não paga nada. */
  aumento: Cents | null;
  novoPreco: Cents | null;
  /** Aumento em pontos-base sobre o preço atual. */
  aumentoBp: number | null;
};

export type CaminhoExtras = {
  /** Unidades a mais por mês. null = cada unidade não deixa margem. */
  porMes: number | null;
  /** Volume total por mês com as extras. */
  totalPorMes: number | null;
};

export type CaminhoNovoPreco = {
  preco: Cents;
  aumento: Cents;
  ganhoMensal: Cents;
  meses: number | null;
};

export type ResultadoPlanejamento = {
  /** Valor de cada parcela (a última pode ser menor). */
  parcela: Cents;
  /** Custos que vêm junto, por mês: mensal + aplicações no volume de hoje. */
  custoExtraMensal: Cents;
  /** Quanto precisa entrar a mais por mês para pagar no prazo e cobrir os custos que vêm junto. */
  alvoMensal: Cents;
  comSobra: CaminhoSobra;
  reajuste: CaminhoReajuste;
  extras: CaminhoExtras;
  comNovoPreco?: CaminhoNovoPreco;
};

function ceilDiv(a: number, b: number): number {
  return Math.floor((a + b - 1) / b);
}

/** Meses para juntar `total` ganhando `ganho` por mês. null se não ganha nada. */
export function mesesParaPagar(total: Cents, ganho: Cents): number | null {
  if (total <= 0) return 0;
  if (ganho <= 0) return null;
  return ceilDiv(total, ganho);
}

export function planejar(e: EntradaPlanejamento): ResultadoPlanejamento {
  const parcela = cents(ceilDiv(e.valorTotal, e.parcelas));
  const custoExtraMensal = cents(e.custoMensal + e.custoPorAplicacao * e.volumeMensal);
  const alvoMensal = cents(ceilDiv(e.valorTotal, e.prazoMeses) + custoExtraMensal);

  // 1. Só com o que já sobra.
  const ganhoSobra = cents(e.sobraMensal - custoExtraMensal);
  const comSobra: CaminhoSobra = {
    ganhoMensal: ganhoSobra,
    meses: mesesParaPagar(e.valorTotal, ganhoSobra),
    parcelaCabe: ganhoSobra >= parcela,
  };

  // 2. Reajuste: o aumento, depois de imposto e taxa, vezes o volume, precisa chegar no alvo.
  let reajuste: CaminhoReajuste = { aumento: null, novoPreco: null, aumentoBp: null };
  if (e.volumeMensal > 0) {
    const aumento = precoParaAlvo(alvoMensal, e.volumeMensal, cents(0), e.deducoesBp);
    reajuste = {
      aumento,
      novoPreco: cents(e.precoUnidade + aumento),
      aumentoBp: Math.round((aumento * BPS_100) / e.precoUnidade),
    };
  }

  // 3. Atendimentos a mais: cada um rende o preço menos imposto, taxa e o custo da aplicação.
  const porMes = sessoesParaAlvo(alvoMensal, e.precoUnidade, e.custoPorAplicacao, e.deducoesBp);
  const extras: CaminhoExtras = { porMes, totalPorMes: porMes === null ? null : e.volumeMensal + porMes };

  const resultado: ResultadoPlanejamento = { parcela, custoExtraMensal, alvoMensal, comSobra, reajuste, extras };

  if (e.novoPreco !== undefined && e.novoPreco > e.precoUnidade) {
    const aumento = cents(e.novoPreco - e.precoUnidade);
    const ganhoMensal = rendaMensal(
      aumento,
      e.volumeMensal,
      { impostoBp: e.deducoesBp, taxasBp: 0, custoPorSessao: cents(0) },
      custoExtraMensal,
    );
    resultado.comNovoPreco = {
      preco: e.novoPreco,
      aumento,
      ganhoMensal,
      meses: mesesParaPagar(e.valorTotal, ganhoMensal),
    };
  }

  return resultado;
}

/** Mês em que termina de pagar, contando o mês atual como o primeiro. */
export function mesDeQuitacao(atual: Mes, meses: number): Mes {
  return somarMeses(atual, Math.max(0, meses - 1));
}
