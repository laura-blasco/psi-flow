import { cents, type Cents } from "@/lib/format/money";
import { precoParaAlvo, unidadesPorMes } from "@/modules/precificacao/simulador";

import type { EntradaPlano, ResultadoPlano, ServicoDoPlano } from "./plano";

/**
 * Caminhos para fechar o plano: propostas com número, nunca decisão automática.
 * Cada caminho muda uma coisa só e mantém o resto do plano como está.
 */
export type Caminho =
  /** Cobrar mais no serviço que mais ocupa a agenda. */
  | {
      tipo: "preco";
      servicoId: string;
      nome: string;
      precoAtual: Cents;
      precoNovo: Cents;
      /** Reajuste de até 50%: acima disso, preço sozinho não é caminho de verdade. */
      realista: boolean;
    }
  /** Fazer mais do serviço que rende mais por hora. */
  | {
      tipo: "mais";
      servicoId: string;
      nome: string;
      unidadesMes: number;
      /** Quanto somar na quantidade do serviço, no período dele (semana ou mês). */
      somarNoPeriodo: number;
      minutosMes: number;
      cabe: boolean;
    }
  /** Abrir horas na semana para caber o que foi pedido. */
  | { tipo: "abrir-horas"; minutosPorSemana: number }
  /** Tirar quantidade do serviço que rende menos por hora, para caber. */
  | {
      tipo: "cortar";
      servicoId: string;
      nome: string;
      unidadesMes: number;
      tirarNoPeriodo: number;
      perdaMensal: Cents;
    }
  /** Com o plano como está, a meta que fecha. */
  | { tipo: "meta"; metaPossivel: Cents }
  /** Plano fechado e com horas livres: o que ainda cabe. */
  | {
      tipo: "folga";
      servicoId: string;
      nome: string;
      unidadesMes: number;
      somarNoPeriodo: number;
      ganhoMensal: Cents;
      minutosLivres: number;
    };

function ceilDiv(a: number, b: number): number {
  return Math.floor((a + b - 1) / b);
}

/** Líquido de uma unidade (atendimento, pacote ou locação), sem imposto, taxa e custo por encontro. */
export function liquidoPorUnidade(s: ServicoDoPlano, e: Pick<EntradaPlano, "impostoBp" | "custoPorSessao">): number {
  const deducoes = Math.round((s.valorUnidade * (e.impostoBp + s.taxasBp)) / 10_000);
  const encontros = s.tipo === "sublocacao" ? 0 : s.tipo === "pacote" ? s.encontrosPorUnidade : 1;
  return s.valorUnidade - deducoes - e.custoPorSessao * encontros;
}

/** Minutos de agenda de uma unidade, com o intervalo depois de cada encontro. */
export function minutosPorUnidade(s: ServicoDoPlano, intervaloMin: number): number {
  if (s.tipo === "sublocacao") return 0;
  const encontros = s.tipo === "pacote" ? s.encontrosPorUnidade : 1;
  return encontros * (s.duracaoMin + intervaloMin);
}

/** Unidades no mês → quanto mexer na quantidade do serviço, no período dele (arredonda para cima). */
function noPeriodo(s: ServicoDoPlano, unidadesMes: number, semanasPorAno: number): number {
  return s.periodo === "semana" ? ceilDiv(unidadesMes * 12, semanasPorAno) : unidadesMes;
}

/** Unidades no mês de um ajuste feito no período do serviço. */
function doPeriodo(s: ServicoDoPlano, quantidade: number, semanasPorAno: number): number {
  return unidadesPorMes(quantidade, s.periodo, semanasPorAno);
}

export function caminhosDoPlano(e: EntradaPlano, r: ResultadoPlano): Caminho[] {
  const caminhos: Caminho[] = [];
  const naAgenda = e.servicos
    .map((s, i) => ({ s, item: r.itens[i]! }))
    .filter(({ s }) => s.tipo !== "sublocacao" && s.duracaoMin > 0 && liquidoPorUnidade(s, e) > 0);
  // Quem rende mais por hora (com ao menos uma unidade possível) e quem rende menos entre os que estão no plano.
  const porHora = (s: ServicoDoPlano) => liquidoPorUnidade(s, e) / minutosPorUnidade(s, e.intervaloMin);
  const melhor = [...naAgenda].sort((a, b) => porHora(b.s) - porHora(a.s))[0];
  const pior = naAgenda.filter(({ item }) => item.unidadesMes > 0).sort((a, b) => porHora(a.s) - porHora(b.s))[0];

  if (r.minutosFaltando > 0) {
    // Arredonda para meia hora: ninguém abre 37 minutos na semana.
    const porSemana = ceilDiv(r.minutosFaltando * 12, r.semanasPorAno);
    caminhos.push({ tipo: "abrir-horas", minutosPorSemana: ceilDiv(porSemana, 30) * 30 });
    if (pior) {
      const porUnidade = minutosPorUnidade(pior.s, e.intervaloMin);
      const tirarNoPeriodo = Math.min(
        pior.s.quantidade,
        noPeriodo(pior.s, ceilDiv(r.minutosFaltando, porUnidade), r.semanasPorAno),
      );
      const unidadesMes = Math.min(pior.item.unidadesMes, doPeriodo(pior.s, tirarNoPeriodo, r.semanasPorAno));
      caminhos.push({
        tipo: "cortar",
        servicoId: pior.s.id,
        nome: pior.s.nome,
        unidadesMes,
        tirarNoPeriodo,
        perdaMensal: cents(unidadesMes * liquidoPorUnidade(pior.s, e)),
      });
    }
  }

  if (r.faltaParaMeta > 0) {
    // Preço: no serviço que mais ocupa a agenda (o "principal" deste plano).
    const principal = naAgenda
      .filter(({ s, item }) => s.tipo === "atendimento" && item.unidadesMes > 0)
      .sort((a, b) => b.item.minutosMes - a.item.minutosMes)[0];
    if (principal) {
      // Novo líquido do serviço = líquido de hoje + o que falta.
      const precoNovo = precoParaAlvo(
        cents(Math.max(0, principal.item.liquido + r.faltaParaMeta)),
        principal.item.unidadesMes,
        e.custoPorSessao,
        e.impostoBp + principal.s.taxasBp,
      );
      caminhos.push({
        tipo: "preco",
        servicoId: principal.s.id,
        nome: principal.s.nome,
        precoAtual: principal.s.valorUnidade,
        precoNovo,
        realista: precoNovo * 2 <= principal.s.valorUnidade * 3,
      });
    }
    if (melhor) {
      const unidadesMes = ceilDiv(r.faltaParaMeta, liquidoPorUnidade(melhor.s, e));
      const minutosMes = unidadesMes * minutosPorUnidade(melhor.s, e.intervaloMin);
      caminhos.push({
        tipo: "mais",
        servicoId: melhor.s.id,
        nome: melhor.s.nome,
        unidadesMes,
        somarNoPeriodo: noPeriodo(melhor.s, unidadesMes, r.semanasPorAno),
        minutosMes,
        cabe: r.minutosUsados + minutosMes <= r.minutosNaAgenda,
      });
    }
    // Meta possível só faz sentido quando o plano já paga os custos fixos.
    if (r.renda > 0) caminhos.push({ tipo: "meta", metaPossivel: r.renda });
  }

  if (r.situacao === "bate" && melhor) {
    const porUnidade = minutosPorUnidade(melhor.s, e.intervaloMin);
    const cabemNoMes = Math.floor(r.minutosLivres / porUnidade);
    // Para baixo: o que soma precisa caber nas horas livres.
    const somarNoPeriodo = melhor.s.periodo === "semana" ? Math.floor((cabemNoMes * 12) / r.semanasPorAno) : cabemNoMes;
    if (somarNoPeriodo > 0) {
      const unidadesMes = doPeriodo(melhor.s, somarNoPeriodo, r.semanasPorAno);
      caminhos.push({
        tipo: "folga",
        servicoId: melhor.s.id,
        nome: melhor.s.nome,
        unidadesMes,
        somarNoPeriodo,
        ganhoMensal: cents(unidadesMes * liquidoPorUnidade(melhor.s, e)),
        minutosLivres: r.minutosLivres,
      });
    }
  }

  return caminhos;
}

/** Serviços na ordem de quanto cada hora de agenda rende (sublocação fica de fora). */
export function rankingPorHora(r: ResultadoPlano): { id: string; nome: string; ganhoPorHora: Cents }[] {
  return r.itens
    .filter((i): i is typeof i & { ganhoPorHora: Cents } => i.ganhoPorHora !== null)
    .map((i) => ({ id: i.id, nome: i.nome, ganhoPorHora: i.ganhoPorHora }))
    .sort((a, b) => b.ganhoPorHora - a.ganhoPorHora);
}
