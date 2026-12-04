import { cents, type Cents } from "@/lib/format/money";

import type { CustosPrevistos } from "./custos";
import type { EntradasDoMes } from "./entradas";

/**
 * Junta custos e entradas no resumo do mês. Valores antes de impostos: o imposto depende
 * do regime de cada psicóloga e fica para quando houver a configuração fiscal.
 */

export type ResultadoDoConsultorio = {
  consultorioId: string | null;
  nome: string;
  custos: Cents;
  entradasPrevistas: Cents;
  /** Entradas previstas menos custos. Negativo = o consultório não se pagou. */
  resultado: Cents;
};

export type ResumoDoMes = {
  custos: Cents;
  entradasPrevistas: Cents;
  recebido: Cents;
  /** Quanto sobra se tudo que está previsto acontecer e for pago. */
  sobraPrevista: Cents;
  /** Quanto já sobrou com o que entrou de fato. */
  sobraAteAgora: Cents;
  porConsultorio: ResultadoDoConsultorio[];
};

export function resumoDoMes(custos: CustosPrevistos, entradas: EntradasDoMes): ResumoDoMes {
  const porConsultorio: ResultadoDoConsultorio[] = custos.porConsultorio.map((o) => {
    const entradasPrevistas = entradas.previstoPorConsultorio.get(o.consultorioId) ?? cents(0);
    return {
      consultorioId: o.consultorioId,
      nome: o.nome,
      custos: o.total,
      entradasPrevistas,
      resultado: cents(entradasPrevistas - o.total),
    };
  });

  // Atendimentos sem consultório, ou de um consultório arquivado depois.
  const conhecidos = new Set(custos.porConsultorio.map((o) => o.consultorioId));
  let semConsultorio = 0;
  for (const [id, valor] of entradas.previstoPorConsultorio) {
    if (id === null || !conhecidos.has(id)) semConsultorio += valor;
  }
  if (semConsultorio !== 0) {
    porConsultorio.push({
      consultorioId: null,
      nome: "Sem consultório",
      custos: cents(0),
      entradasPrevistas: cents(semConsultorio),
      resultado: cents(semConsultorio),
    });
  }

  return {
    custos: custos.total,
    entradasPrevistas: entradas.previsto.liquido,
    recebido: entradas.recebido.liquido,
    sobraPrevista: cents(entradas.previsto.liquido - custos.total),
    sobraAteAgora: cents(entradas.recebido.liquido - custos.total),
    porConsultorio,
  };
}
