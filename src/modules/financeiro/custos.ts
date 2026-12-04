import { cents, type Cents } from "@/lib/format/money";
import { monthlyCostCents, type RecurringCost } from "@/modules/consultorios/costs";
import type { CustoFixo } from "@/modules/precificacao/simulador";

/**
 * Custos previstos do mês: quanto cada consultório pesa e quanto pesam os custos gerais.
 *
 * Usa o PESO MENSAL de cada custo (anuais divididos por 12, mesma regra do cadastro), porque
 * o objetivo é previsibilidade: a anuidade do CRP entra um pouquinho todo mês, e não toda
 * de uma vez no mês do boleto. Custos variáveis entram pela estimativa cadastrada.
 */

export type ConsultorioDoResumo = { id: string; name: string };

export type CustoDoResumo = RecurringCost & {
  id: string;
  description: string;
  office_id: string | null;
};

export type ItemDeCusto = { id: string; descricao: string; valorMensal: Cents };

export type CustosDoConsultorio = {
  consultorioId: string;
  nome: string;
  itens: ItemDeCusto[];
  total: Cents;
};

export type CustosPrevistos = {
  porConsultorio: CustosDoConsultorio[];
  gerais: { itens: ItemDeCusto[]; total: Cents };
  total: Cents;
};

function somar(itens: readonly ItemDeCusto[]): Cents {
  return cents(itens.reduce((t, i) => t + i.valorMensal, 0));
}

/**
 * Recebe só consultórios ativos e custos ativos. Custos de um consultório que não está na
 * lista (arquivado) ficam de fora, para o total bater com a tela de cadastro.
 */
export function custosPrevistos(
  consultorios: readonly ConsultorioDoResumo[],
  custos: readonly CustoDoResumo[],
): CustosPrevistos {
  const item = (c: CustoDoResumo): ItemDeCusto => ({
    id: c.id,
    descricao: c.description,
    valorMensal: monthlyCostCents(c),
  });

  const porConsultorio = consultorios.map((o) => {
    const itens = custos.filter((c) => c.office_id === o.id).map(item);
    return { consultorioId: o.id, nome: o.name, itens, total: somar(itens) };
  });
  const itensGerais = custos.filter((c) => c.office_id === null).map(item);
  const gerais = { itens: itensGerais, total: somar(itensGerais) };
  const total = cents(porConsultorio.reduce<number>((t, o) => t + o.total, gerais.total));

  return { porConsultorio, gerais, total };
}

/**
 * Ponte para o simulador de hora clínica: uma linha por consultório que tem custo e uma
 * linha para os custos gerais. Consultórios sem custo (ex.: "Online") não poluem a lista.
 */
export function custosParaSimulador(previstos: CustosPrevistos): CustoFixo[] {
  const linhas: CustoFixo[] = previstos.porConsultorio
    .filter((o) => o.total > 0)
    .map((o) => ({
      rotulo: o.nome,
      valorMensal: o.total,
      origem: { tipo: "consultorio", consultorioId: o.consultorioId },
    }));
  if (previstos.gerais.total > 0) {
    linhas.push({ rotulo: "Custos gerais", valorMensal: previstos.gerais.total, origem: { tipo: "gerais" } });
  }
  return linhas;
}
