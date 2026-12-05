import { cents } from "@/lib/format/money";
import { BPS_100 } from "@/lib/format/percent";
import type { ServicoDoSimulador } from "@/modules/precificacao/campos";

import { semanasTrabalhadas, type ServicoDoPlano } from "./plano";

/** Respostas das perguntas da primeira vez, já com um ponto de partida razoável. */
export const PADROES = {
  /** 30 horas por semana em 5 dias: 6 horas por dia. */
  minutosPorSemana: 30 * 60,
  diasPorSemana: 5,
  /** Férias e feriados: 6 semanas (mesmo padrão do simulador, 46 semanas trabalhadas). */
  semanasDeFolga: 6,
  intervaloMin: 10,
  impostoBp: 600,
  duracaoPadraoMin: 50,
} as const;

/**
 * Atendimento avulso conta por semana (é assim que a agenda é pensada); pacote e
 * sublocação, por mês. A quantidade de partida é a média dos últimos meses.
 */
export function servicoParaPlano(
  s: ServicoDoSimulador,
  semanasDeFolga: number = PADROES.semanasDeFolga,
): ServicoDoPlano {
  const tipo = s.tipo === "room_rental" ? "sublocacao" : s.unidade === "pacote" ? "pacote" : "atendimento";
  const porSemana = Math.round((s.volumeDoMes * 12) / semanasTrabalhadas(semanasDeFolga));
  // Atendimento raro (menos de 1 por semana) fica por mês, para não virar zero.
  const periodo = tipo === "atendimento" && (porSemana > 0 || s.volumeDoMes === 0) ? "semana" : "mes";
  const quantidade = periodo === "semana" ? porSemana : s.volumeDoMes;
  return {
    id: s.id,
    nome: s.nome,
    tipo,
    valorUnidade: cents(s.precoUnidade),
    quantidade,
    periodo,
    encontrosPorUnidade: tipo === "pacote" ? Math.max(1, s.encontrosPorUnidade) : 1,
    duracaoMin: tipo === "sublocacao" ? 0 : s.duracaoMin,
    taxasBp: Math.min(s.taxaMediaBp, BPS_100 - 1),
  };
}

/** Duração usada para dizer "quantos atendimentos cabem": a do atendimento mais feito, ou 50 min. */
export function duracaoDeReferencia(servicos: readonly ServicoDoPlano[]): number {
  const atendimentos = servicos.filter((s) => s.tipo === "atendimento" && s.duracaoMin > 0);
  if (atendimentos.length === 0) return PADROES.duracaoPadraoMin;
  return [...atendimentos].sort((a, b) => b.quantidade - a.quantidade)[0]!.duracaoMin;
}
