import { z } from "zod";

import { cents, type Cents } from "@/lib/format/money";
import { BPS_100 } from "@/lib/format/percent";
import {
  calcularCapacidade,
  calcularOutrosServicos,
  unidadesPorMes,
  type OutroServico,
  type ResultadoOutroServico,
  type TipoOutroServico,
} from "@/modules/precificacao/simulador";

/**
 * Estrutura do negócio: "quero receber X por mês, com estes serviços, nestas horas.
 * Isso fecha?" Diferente do simulador de hora clínica (que calcula o preço do serviço
 * principal), aqui todos os serviços entram com a quantidade planejada, e a conta diz
 * quanto sobra, quanto falta para a meta e se tudo cabe nas horas que a pessoa quer
 * trabalhar. As fórmulas de cada serviço são as do simulador (calcularOutrosServicos),
 * para as duas telas nunca darem números diferentes.
 *
 * Dinheiro em centavos, percentuais em pontos-base, tempo em minutos.
 */

export type ServicoDoPlano = {
  /** Id do serviço do cadastro. */
  id: string;
  nome: string;
  tipo: TipoOutroServico;
  /** Valor de um atendimento, de um pacote ou de uma locação. */
  valorUnidade: Cents;
  /** Quantas unidades no período. */
  quantidade: number;
  periodo: "semana" | "mes";
  /** 1 no atendimento; no pacote, quantos encontros ele tem. */
  encontrosPorUnidade: number;
  /** Duração de cada encontro. Ignorada na sublocação. */
  duracaoMin: number;
  /** Taxa do canal ou da maquininha sobre este serviço. */
  taxasBp: number;
};

export type EntradaPlano = {
  /** Quanto quer levar para casa por mês, livre de custos e impostos. */
  metaRendaMensal: Cents;
  /** Horas que quer trabalhar por semana, em minutos (atendendo, sem contar o resto). */
  minutosPorSemana: number;
  diasPorSemana: number;
  /** Semanas sem atender no ano: férias e feriados. */
  semanasDeFolga: number;
  /** Custos fixos do mês (consultórios e custos gerais do cadastro). */
  custosFixosMes: Cents;
  /** Entradas do mês que não vêm dos serviços, já líquidas. */
  outrasEntradasMes: Cents;
  impostoBp: number;
  /** Custo que só existe quando há encontro (ex.: sala por hora). */
  custoPorSessao: Cents;
  /** Intervalo depois de cada encontro. */
  intervaloMin: number;
  servicos: ServicoDoPlano[];
};

export const MAX_SERVICOS_PLANO = 20;

const centavos = z
  .number()
  .int()
  .nonnegative("O valor não pode ser negativo.")
  .max(100_000_000_00, "Valor alto demais.");

export const entradaPlanoSchema = z
  .object({
    metaRendaMensal: centavos,
    minutosPorSemana: z
      .number()
      .int()
      .min(60, "Ao menos 1 hora por semana.")
      .max(80 * 60, "No máximo 80 horas por semana."),
    diasPorSemana: z.number().int().min(1, "Ao menos 1 dia.").max(7, "A semana tem 7 dias."),
    semanasDeFolga: z.number().int().min(0).max(26, "No máximo 26 semanas de folga."),
    custosFixosMes: centavos,
    outrasEntradasMes: centavos,
    impostoBp: z
      .number()
      .int()
      .min(0)
      .max(BPS_100 - 1, "Abaixo de 100%."),
    custoPorSessao: centavos,
    intervaloMin: z.number().int().min(0).max(240, "Intervalo de no máximo 4 horas."),
    servicos: z
      .array(
        z.object({
          id: z.string().min(1),
          nome: z.string().trim().min(1).max(80),
          tipo: z.enum(["atendimento", "pacote", "sublocacao"]),
          valorUnidade: centavos,
          quantidade: z.number().int().min(0).max(500, "Quantidade alta demais."),
          periodo: z.enum(["semana", "mes"]),
          encontrosPorUnidade: z.number().int().min(1).max(100),
          duracaoMin: z.number().int().min(0).max(600),
          taxasBp: z
            .number()
            .int()
            .min(0)
            .max(BPS_100 - 1),
        }),
      )
      .max(MAX_SERVICOS_PLANO, `Use no máximo ${MAX_SERVICOS_PLANO} serviços.`),
  })
  .refine((e) => e.minutosPorSemana <= e.diasPorSemana * 24 * 60, {
    message: "Horas demais para os dias escolhidos.",
    path: ["minutosPorSemana"],
  })
  .refine((e) => e.servicos.every((s) => e.impostoBp + s.taxasBp < BPS_100), {
    message: "Imposto e taxa de um serviço somados precisam ficar abaixo de 100%.",
    path: ["servicos"],
  });

export function semanasTrabalhadas(semanasDeFolga: number): number {
  return Math.max(1, 52 - semanasDeFolga);
}

/** Quantos atendimentos de `duracaoMin` cabem nas horas que a pessoa quer trabalhar. */
export type CapacidadeDasHoras = {
  porDia: number;
  porSemana: number;
  porMes: number;
};

/**
 * Traduz "quero trabalhar N horas por semana" em atendimentos por dia, semana e mês.
 * Mesma regra do simulador: a última sessão do dia não precisa de intervalo depois dela.
 */
export function capacidadeDasHoras(
  e: Pick<EntradaPlano, "minutosPorSemana" | "diasPorSemana" | "semanasDeFolga" | "intervaloMin">,
  duracaoMin: number,
): CapacidadeDasHoras {
  if (duracaoMin <= 0 || e.diasPorSemana <= 0) return { porDia: 0, porSemana: 0, porMes: 0 };
  const minutosPorDia = Math.floor(e.minutosPorSemana / e.diasPorSemana);
  if (minutosPorDia < duracaoMin) return { porDia: 0, porSemana: 0, porMes: 0 };
  const c = calcularCapacidade({
    diasPorSemana: e.diasPorSemana,
    minutosPorDia,
    duracaoSessaoMin: duracaoMin,
    intervaloMin: e.intervaloMin,
    semanasPorAno: semanasTrabalhadas(e.semanasDeFolga),
    ocupacaoBp: BPS_100,
  });
  return { porDia: c.sessoesPorDia, porSemana: c.sessoesPorSemana, porMes: c.sessoesNaAgendaMes };
}

export type ItemDoPlano = ResultadoOutroServico & {
  id: string;
  /** Líquido por hora de agenda que o serviço ocupa (com intervalo). Nulo se não usa agenda. */
  ganhoPorHora: Cents | null;
};

export type SituacaoDoPlano = "bate" | "falta-dinheiro" | "nao-cabe" | "nao-cabe-e-falta";

export type ResultadoPlano = {
  itens: ItemDoPlano[];
  faturamento: Cents;
  /** Líquido de todos os serviços (sem imposto, taxas e custo por encontro). */
  liquidoServicos: Cents;
  custosFixosMes: Cents;
  outrasEntradasMes: Cents;
  /** O que sobra para levar para casa no mês. Pode ser negativo. */
  renda: Cents;
  faltaParaMeta: Cents;
  sobraAlemDaMeta: Cents;
  /** Minutos de agenda no mês, pelas horas que quer trabalhar. */
  minutosNaAgenda: number;
  minutosUsados: number;
  minutosLivres: number;
  minutosFaltando: number;
  semanasPorAno: number;
  situacao: SituacaoDoPlano;
};

/**
 * Minutos de agenda no mês médio. Cada dia ganha um intervalo de folga, porque o último
 * encontro do dia não precisa de intervalo depois dele (a conta de cada serviço inclui).
 */
export function minutosNaAgendaDoMes(
  e: Pick<EntradaPlano, "minutosPorSemana" | "diasPorSemana" | "semanasDeFolga" | "intervaloMin">,
): number {
  const porSemana = e.minutosPorSemana + e.diasPorSemana * e.intervaloMin;
  return Math.floor((porSemana * semanasTrabalhadas(e.semanasDeFolga)) / 12);
}

export function calcularPlano(e: EntradaPlano): ResultadoPlano {
  const semanasPorAno = semanasTrabalhadas(e.semanasDeFolga);
  const outros: OutroServico[] = e.servicos.map((s) => ({
    nome: s.nome,
    tipo: s.tipo,
    valorUnidade: s.valorUnidade,
    unidadesMes: unidadesPorMes(s.quantidade, s.periodo, semanasPorAno),
    encontrosPorUnidade: s.tipo === "pacote" ? s.encontrosPorUnidade : 1,
    duracaoMin: s.tipo === "sublocacao" ? 0 : s.duracaoMin,
    taxasBp: s.taxasBp,
  }));
  const r = calcularOutrosServicos(outros, e);
  const itens: ItemDoPlano[] = r.itens.map((item, i) => ({
    ...item,
    id: e.servicos[i]!.id,
    ganhoPorHora: item.minutosMes > 0 ? cents(Math.round((item.liquido * 60) / item.minutosMes)) : null,
  }));

  const renda = cents(r.liquido + e.outrasEntradasMes - e.custosFixosMes);
  const minutosNaAgenda = minutosNaAgendaDoMes(e);
  const minutosUsados = r.minutosMes;
  const minutosFaltando = Math.max(0, minutosUsados - minutosNaAgenda);
  const faltaParaMeta = cents(Math.max(0, e.metaRendaMensal - renda));
  const cabe = minutosFaltando === 0;
  const bate = faltaParaMeta === 0;

  return {
    itens,
    faturamento: r.faturamento,
    liquidoServicos: r.liquido,
    custosFixosMes: e.custosFixosMes,
    outrasEntradasMes: e.outrasEntradasMes,
    renda,
    faltaParaMeta,
    sobraAlemDaMeta: cents(Math.max(0, renda - e.metaRendaMensal)),
    minutosNaAgenda,
    minutosUsados,
    minutosLivres: Math.max(0, minutosNaAgenda - minutosUsados),
    minutosFaltando,
    semanasPorAno,
    situacao: cabe ? (bate ? "bate" : "falta-dinheiro") : bate ? "nao-cabe" : "nao-cabe-e-falta",
  };
}
