import { cents } from "@/lib/format/money";

import type { Caminho } from "./caminhos";
import type { EntradaPlano, ServicoDoPlano } from "./plano";

const MAX_QUANTIDADE = 500;
const MAX_MINUTOS_SEMANA = 80 * 60;

function mudarServico(e: EntradaPlano, id: string, f: (s: ServicoDoPlano) => Partial<ServicoDoPlano>): EntradaPlano {
  return { ...e, servicos: e.servicos.map((s) => (s.id === id ? { ...s, ...f(s) } : s)) };
}

/** O plano com um caminho aplicado, para a pessoa testar com um toque (nada é salvo). */
export function aplicarCaminho(e: EntradaPlano, c: Caminho): EntradaPlano {
  switch (c.tipo) {
    case "preco":
      return mudarServico(e, c.servicoId, () => ({ valorUnidade: c.precoNovo }));
    case "mais":
    case "folga":
      return mudarServico(e, c.servicoId, (s) => ({
        quantidade: Math.min(MAX_QUANTIDADE, s.quantidade + c.somarNoPeriodo),
      }));
    case "cortar":
      return mudarServico(e, c.servicoId, (s) => ({ quantidade: Math.max(0, s.quantidade - c.tirarNoPeriodo) }));
    case "abrir-horas":
      return {
        ...e,
        minutosPorSemana: Math.min(
          MAX_MINUTOS_SEMANA,
          e.diasPorSemana * 24 * 60,
          e.minutosPorSemana + c.minutosPorSemana,
        ),
      };
    case "meta":
      return { ...e, metaRendaMensal: cents(c.metaPossivel) };
  }
}
