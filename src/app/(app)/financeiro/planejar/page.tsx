import type { Metadata } from "next";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents } from "@/lib/format/money";
import { todayIn } from "@/modules/agenda/time";
import {
  carregarCustosPrevistos,
  carregarEntradasDoMes,
  carregarLancamentosDoMes,
  carregarPacotesDoMes,
} from "@/modules/financeiro/dados";
import { entradasDoMes } from "@/modules/financeiro/entradas";
import { custosComSaidas, saidasDoMes } from "@/modules/financeiro/lancamentos";
import { limitesDoMes, mesAtual, rotuloDoMes, somarMeses, type Mes } from "@/modules/financeiro/mes";
import { resumoDoMes } from "@/modules/financeiro/resumo";
import { camposIniciais } from "@/modules/planejamento/campos";
import { carregarServicosParaPlanejar } from "@/modules/planejamento/dados";
import { PlanejamentoForm } from "@/modules/planejamento/planejamento-form";

export const metadata: Metadata = { title: "Planejar um investimento" };

export default async function Page() {
  const { supabase, workspace } = await requireWorkspace();
  const mes = mesAtual(workspace.timezone);
  const hoje = todayIn(workspace.timezone);
  // O mês atual e os dois anteriores: médias mais estáveis do que um mês só.
  const meses = [-2, -1, 0].map((d) => somarMeses(mes, d));
  const limites = meses.map((m) => limitesDoMes(m, workspace.timezone));

  const [servicos, custosFixos, ...porMes] = await Promise.all([
    carregarServicosParaPlanejar(supabase, limites),
    carregarCustosPrevistos(supabase),
    ...limites.map((l) =>
      Promise.all([
        carregarEntradasDoMes(supabase, l),
        carregarPacotesDoMes(supabase, l),
        carregarLancamentosDoMes(supabase, l),
      ]),
    ),
  ]);

  // Sobra prevista de cada mês, com a mesma conta da tela do Financeiro.
  const sobras = porMes.map(([atendimentos, pacotes, lancamentos], i) => {
    const l = limites[i]!;
    const custos = custosComSaidas(custosFixos, saidasDoMes(lancamentos, l));
    const entradas = entradasDoMes(atendimentos, l, pacotes, { lancamentos, hoje });
    const temMovimento = atendimentos.length > 0 || pacotes.length > 0 || lancamentos.length > 0;
    return { sobra: resumoDoMes(custos, entradas).sobraPrevista, temMovimento };
  });
  // Média desde o primeiro mês com movimento (quem começou agora não fica com meses vazios).
  const primeiro = sobras.findIndex((s) => s.temMovimento);
  const considerados = primeiro === -1 ? [] : sobras.slice(primeiro);
  const sobraMedia =
    considerados.length > 0
      ? cents(Math.round(considerados.reduce((t, s) => t + s.sobra, 0) / considerados.length))
      : custosFixos.total > 0
        ? cents(-custosFixos.total)
        : null;
  const periodo =
    considerados.length > 1
      ? `a média de ${considerados.length} meses (${rotuloCurto(meses[primeiro]!)} a ${rotuloCurto(mes)})`
      : `a previsão de ${rotuloDoMes(mes)}`;

  return (
    <PlanejamentoForm
      iniciais={camposIniciais(servicos, sobraMedia)}
      servicos={servicos}
      mesAtual={mes}
      sobraSugerida={sobraMedia === null ? null : { valor: sobraMedia, periodo }}
    />
  );
}

const mesCurto = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });

/** { ano: 2026, mes: 11 } → "nov." */
function rotuloCurto(m: Mes): string {
  return mesCurto.format(new Date(Date.UTC(m.ano, m.mes - 1, 15)));
}
