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
 * Vários serviços: o serviço principal (ex.: psicoterapia) ocupa o que sobra da agenda e é
 * dele o preço calculado. Os outros serviços (avaliação, pacotes, sublocação) entram com
 * valor e quantidade fixos: o que deixam de líquido abate a conta, e os encontros deles
 * tiram horários da agenda do principal. Sublocação não usa a sua agenda.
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

export type TipoOutroServico = "atendimento" | "pacote" | "sublocacao";

/** Um serviço além do principal, com valor e quantidade fixos no mês. */
export type OutroServico = {
  nome: string;
  tipo: TipoOutroServico;
  /** Valor de cada unidade: um atendimento, um pacote ou uma locação. */
  valorUnidade: Cents;
  /** Quantas unidades por mês (atendimentos, pacotes vendidos ou locações). */
  unidadesMes: number;
  /** Encontros em cada unidade: 1 no atendimento, os do pacote no pacote. Ignorado na sublocação. */
  encontrosPorUnidade: number;
  /** Duração de cada encontro, em minutos. Ignorado na sublocação. */
  duracaoMin: number;
  /** Taxas deste serviço (canal, maquininha). */
  taxasBp: number;
};

export type EntradaSimulador = {
  /** Nome do serviço principal, só para os textos. */
  nomePrincipal?: string;
  /** Outros serviços do mês, além do principal. Opcional. */
  outrosServicos?: OutroServico[];
  /**
   * Sessões do principal que pretende marcar por semana. Opcional: sem ela, o principal
   * ocupa todo o resto da agenda. Com ela, a conta usa essa quantidade (se couber).
   */
  sessoesPrevistasSemana?: number;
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

const outroServicoSchema = z.object({
  nome: z.string().trim().min(1).max(80),
  tipo: z.enum(["atendimento", "pacote", "sublocacao"]),
  valorUnidade: centavos,
  unidadesMes: z.number().int().min(0).max(2000, "Quantidade alta demais."),
  encontrosPorUnidade: z.number().int().min(1, "Ao menos 1 encontro.").max(100, "No máximo 100 encontros."),
  duracaoMin: z.number().int().min(0).max(600, "No máximo 10 horas."),
  taxasBp: z
    .number()
    .int()
    .min(0)
    .max(BPS_100 - 1, "Abaixo de 100%."),
});

export const MAX_OUTROS_SERVICOS = 20;

export const entradaSimuladorSchema = z
  .object({
    nomePrincipal: z.string().trim().max(80).optional(),
    sessoesPrevistasSemana: z
      .number()
      .int()
      .min(1, "Ao menos 1 por semana.")
      .max(200, "Sessões demais por semana.")
      .optional(),
    outrosServicos: z
      .array(outroServicoSchema)
      .max(MAX_OUTROS_SERVICOS, `Use no máximo ${MAX_OUTROS_SERVICOS} serviços.`)
      .optional(),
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
  })
  .refine((e) => (e.outrosServicos ?? []).every((o) => e.impostoBp + o.taxasBp < BPS_100), {
    message: "Imposto e taxa de um serviço somados precisam ficar abaixo de 100%.",
    path: ["outrosServicos"],
  });

export type Capacidade = {
  sessoesPorDia: number;
  sessoesPorSemana: number;
  /** Quantas sessões cabem na agenda num mês médio. */
  sessoesNaAgendaMes: number;
  /** Horários do mês (do tamanho da sessão principal) ocupados pelos outros serviços. */
  horariosOutrosServicos: number;
  /** Quantas sessões do principal, descontados os outros serviços e a ocupação, devem acontecer e ser pagas. */
  sessoesRealizadasMes: number;
};

export type ResultadoOutroServico = {
  nome: string;
  tipo: TipoOutroServico;
  unidadesMes: number;
  /** Encontros no mês que usam a sua agenda (zero na sublocação). */
  encontrosMes: number;
  faturamento: Cents;
  imposto: Cents;
  taxas: Cents;
  /** Custo por sessão (ex.: sala por hora) de cada encontro. */
  custoEncontros: Cents;
  /** O que sobra deste serviço no mês. Pode ser negativo. */
  liquido: Cents;
  /** Minutos de agenda no mês, com o intervalo depois de cada encontro. */
  minutosMes: number;
};

/** A agenda do mês em minutos, para mostrar o que cada coisa ocupa e o que não cabe. */
export type AgendaDoMes = {
  /** Tamanho de um horário: sessão principal + intervalo. */
  minutosPorHorario: number;
  minutosNaAgenda: number;
  minutosOutrosServicos: number;
  /** Horários marcados do principal (antes de faltas e vagos). */
  horariosPrincipal: number;
  minutosPrincipal: number;
  /** O que fica livre depois de tudo (nunca negativo). */
  minutosLivres: number;
  /** Quanto falta de agenda para caber tudo o que foi pedido (zero se cabe). */
  minutosFaltando: number;
  /** Sessões previstas do principal por mês, quando informadas. */
  previstasMes?: number;
  /** Quantas sessões do principal cabem por mês depois dos outros serviços. */
  horariosLivresParaPrincipal: number;
  /** Até quantas sessões do principal por semana cabem depois dos outros serviços. */
  maxPrevistasSemana: number;
  /** Para cada outro serviço que usa a agenda: até quantas unidades cabem, mantidos os demais. */
  cabe: { nome: string; unidadesMes: number; maxUnidades: number }[];
};

export type ResultadoOutrosServicos = {
  itens: ResultadoOutroServico[];
  faturamento: Cents;
  liquido: Cents;
  minutosMes: number;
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
  nomePrincipal: string;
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
  /** Só existe quando há outros serviços. */
  outrosServicos?: ResultadoOutrosServicos;
  agenda: AgendaDoMes;
};

export type ErroSimulador =
  | { tipo: "agenda-vazia" }
  /** Os outros serviços ocupam a agenda toda: não sobra horário para o principal. */
  | { tipo: "sem-horario-para-principal"; agenda: AgendaDoMes };

export const NOME_PRINCIPAL_PADRAO = "Sessão";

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
  return { sessoesPorDia, sessoesPorSemana, sessoesNaAgendaMes, horariosOutrosServicos: 0, sessoesRealizadasMes };
}

/** Quantidade por semana → por mês, pelas semanas trabalhadas no ano (arredondado). */
export function unidadesPorMes(quantidade: number, periodo: "mes" | "semana", semanasPorAno: number): number {
  return periodo === "semana" ? Math.round((quantidade * semanasPorAno) / 12) : quantidade;
}

/** Quanto cada outro serviço fatura, paga e deixa no mês, e quanto tempo de agenda usa. */
export function calcularOutrosServicos(
  outros: readonly OutroServico[],
  e: Pick<EntradaSimulador, "impostoBp" | "custoPorSessao" | "intervaloMin">,
): ResultadoOutrosServicos {
  const itens = outros.map((o): ResultadoOutroServico => {
    const encontrosMes = o.tipo === "sublocacao" ? 0 : o.unidadesMes * o.encontrosPorUnidade;
    const faturamento = cents(o.valorUnidade * o.unidadesMes);
    const imposto = cents(Math.round((faturamento * e.impostoBp) / BPS_100));
    const taxas = cents(Math.round((faturamento * o.taxasBp) / BPS_100));
    const custoEncontros = cents(e.custoPorSessao * encontrosMes);
    return {
      nome: o.nome,
      tipo: o.tipo,
      unidadesMes: o.unidadesMes,
      encontrosMes,
      faturamento,
      imposto,
      taxas,
      custoEncontros,
      liquido: cents(faturamento - imposto - taxas - custoEncontros),
      minutosMes: encontrosMes > 0 ? encontrosMes * (o.duracaoMin + e.intervaloMin) : 0,
    };
  });
  return {
    itens,
    faturamento: cents(itens.reduce((t, i) => t + i.faturamento, 0)),
    liquido: cents(itens.reduce((t, i) => t + i.liquido, 0)),
    minutosMes: itens.reduce((t, i) => t + i.minutosMes, 0),
  };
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

/**
 * Quanto da agenda do mês cada coisa ocupa. Os outros serviços entram com o que foi pedido;
 * o principal, com as sessões previstas (ou todo o resto). `minutosFaltando` mostra o
 * conflito: quanto a mais de agenda seria preciso para caber tudo.
 */
export function calcularAgendaDoMes(
  e: Pick<EntradaSimulador, "duracaoSessaoMin" | "intervaloMin" | "outrosServicos" | "semanasPorAno">,
  outros: ResultadoOutrosServicos | undefined,
  horariosNaAgenda: number,
  horariosPrincipal: number,
  previstasMes?: number,
): AgendaDoMes {
  const slot = e.duracaoSessaoMin + e.intervaloMin;
  const minutosNaAgenda = horariosNaAgenda * slot;
  const minutosOutros = outros?.minutosMes ?? 0;
  const minutosPrincipal = horariosPrincipal * slot;
  // O que foi pedido: os outros serviços + as sessões previstas (sem previsão, só os outros).
  const pedido = minutosOutros + (previstasMes ?? 0) * slot;
  const horariosOutros = ceilDiv(minutosOutros, slot);

  const cabe = (e.outrosServicos ?? []).flatMap((o, i) => {
    const item = outros?.itens[i];
    if (!item || item.minutosMes === 0) return [];
    const porUnidade = o.encontrosPorUnidade * (o.duracaoMin + e.intervaloMin);
    // Mantidos os demais serviços e as sessões previstas do principal.
    const resto = minutosNaAgenda - (minutosOutros - item.minutosMes) - (previstasMes ?? 0) * slot;
    return [{ nome: o.nome, unidadesMes: o.unidadesMes, maxUnidades: Math.max(0, Math.floor(resto / porUnidade)) }];
  });

  return {
    minutosPorHorario: slot,
    minutosNaAgenda,
    minutosOutrosServicos: minutosOutros,
    horariosPrincipal,
    minutosPrincipal,
    minutosLivres: Math.max(0, minutosNaAgenda - minutosOutros - minutosPrincipal),
    minutosFaltando: Math.max(0, pedido - minutosNaAgenda),
    ...(previstasMes !== undefined ? { previstasMes } : {}),
    horariosLivresParaPrincipal: Math.max(0, horariosNaAgenda - horariosOutros),
    maxPrevistasSemana: Math.floor((Math.max(0, horariosNaAgenda - horariosOutros) * 12) / e.semanasPorAno),
    cabe,
  };
}

export function simular(
  e: EntradaSimulador,
): { ok: true; resultado: ResultadoSimulador } | { ok: false; erro: ErroSimulador } {
  const custosFixosMes = somarCustos(e.custosFixos);
  const outrasEntradasMes = cents(e.outrasEntradasMensais ?? 0);
  const outros = e.outrosServicos?.length ? calcularOutrosServicos(e.outrosServicos, e) : undefined;
  // Sublocação, entradas avulsas e o líquido dos outros serviços pagam parte das contas (e, se sobrar, parte da meta).
  const abatimento = outrasEntradasMes + (outros?.liquido ?? 0);
  const custosACobrir = cents(Math.max(0, custosFixosMes - abatimento));
  const alvoMeta = cents(Math.max(0, custosFixosMes + e.metaRendaMensal - abatimento));
  const deducoesBp = e.impostoBp + e.taxasBp;

  const agenda = calcularCapacidade(e);
  const slot = e.duracaoSessaoMin + e.intervaloMin;
  // Os encontros dos outros serviços, em horários do tamanho da sessão principal (arredondado para cima).
  const horariosOutros = outros ? ceilDiv(outros.minutosMes, slot) : 0;
  const horariosLivres = Math.max(0, agenda.sessoesNaAgendaMes - horariosOutros);
  const previstasMes =
    e.sessoesPrevistasSemana !== undefined
      ? unidadesPorMes(e.sessoesPrevistasSemana, "semana", e.semanasPorAno)
      : undefined;
  // Sem previsão, o principal ocupa todo o resto; com previsão, só o que cabe dela.
  const horariosPrincipal = previstasMes === undefined ? horariosLivres : Math.min(previstasMes, horariosLivres);
  const agendaDoMes = calcularAgendaDoMes(e, outros, agenda.sessoesNaAgendaMes, horariosPrincipal, previstasMes);
  const capacidade: Capacidade = {
    ...agenda,
    horariosOutrosServicos: horariosOutros,
    sessoesRealizadasMes: Math.floor((horariosPrincipal * e.ocupacaoBp) / BPS_100),
  };
  const n = capacidade.sessoesRealizadasMes;
  if (n <= 0) {
    if (horariosOutros > 0 && agenda.sessoesRealizadasMes > 0) {
      return { ok: false, erro: { tipo: "sem-horario-para-principal", agenda: agendaDoMes } };
    }
    return { ok: false, erro: { tipo: "agenda-vazia" } };
  }

  const precoEquilibrio = precoParaAlvo(custosACobrir, n, e.custoPorSessao, deducoesBp);
  const precoMinimo = precoParaAlvo(alvoMeta, n, e.custoPorSessao, deducoesBp);

  const resultado: ResultadoSimulador = {
    nomePrincipal: e.nomePrincipal?.trim() || NOME_PRINCIPAL_PADRAO,
    custosFixosMes,
    outrasEntradasMes,
    custosACobrir,
    deducoesBp,
    capacidade,
    precoEquilibrio,
    precoMinimo,
    composicao: composicao(precoMinimo, n, e, custosACobrir),
    ...(outros ? { outrosServicos: outros } : {}),
    agenda: agendaDoMes,
  };

  if (e.precoAtual !== undefined && e.precoAtual > 0) {
    const sessoesParaMeta = sessoesParaAlvo(alvoMeta, e.precoAtual, e.custoPorSessao, deducoesBp);
    resultado.precoAtual = {
      preco: e.precoAtual,
      sessoesEquilibrio: sessoesParaAlvo(custosACobrir, e.precoAtual, e.custoPorSessao, deducoesBp),
      sessoesParaMeta,
      cabeNaAgenda: sessoesParaMeta !== null && sessoesParaMeta <= n,
      rendaNaOcupacao: rendaMensal(e.precoAtual, n, e, cents(custosFixosMes - abatimento)),
    };
  }

  return { ok: true, resultado };
}
