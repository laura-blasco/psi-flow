import { formatBps } from "@/lib/format/percent";

import type { EntradaSimulador, ResultadoSimulador } from "./simulador";

/**
 * Avisos de plausibilidade: a conta está certa, mas a entrada provavelmente não.
 * Não bloqueiam o resultado; só pedem para a pessoa conferir.
 */
export function avisosDoSimulador(e: EntradaSimulador, r: ResultadoSimulador): string[] {
  const avisos: string[] = [];
  if (r.deducoesBp > 3000) {
    avisos.push(
      `Impostos e taxas somam ${formatBps(r.deducoesBp)} do que você recebe. O comum fica entre 6% e 20%. Confira os percentuais.`,
    );
  }
  if (e.minutosPorDia > 12 * 60) {
    avisos.push("Mais de 12 horas de atendimento por dia é difícil de sustentar. Confira as horas por dia.");
  } else if (r.capacidade.sessoesPorDia > 10) {
    avisos.push(`São ${r.capacidade.sessoesPorDia} sessões por dia. Confira se esse ritmo é sustentável.`);
  }
  if (e.semanasPorAno > 50) {
    avisos.push("Mais de 50 semanas no ano deixa pouco espaço para férias e feriados.");
  }
  if (e.ocupacaoBp === 10_000) {
    avisos.push(
      "Ocupação de 100% supõe que nenhum paciente falta ou desmarca. Um valor entre 70% e 85% é mais realista.",
    );
  }
  if (e.precoAtual !== undefined && r.precoAtual && e.precoAtual > 0 && e.precoAtual < r.precoEquilibrio) {
    avisos.push("O preço que você cobra hoje não paga nem os custos do mês na ocupação informada.");
  }
  return avisos;
}
