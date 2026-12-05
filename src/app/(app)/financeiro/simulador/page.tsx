import type { Metadata } from "next";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents } from "@/lib/format/money";
import { todayIn } from "@/modules/agenda/time";
import { custosParaSimulador } from "@/modules/financeiro/custos";
import {
  carregarCustosPrevistos,
  carregarEntradasDoMes,
  carregarLancamentosDoMes,
  carregarPacotesDoMes,
  carregarSugestoesDoSimulador,
} from "@/modules/financeiro/dados";
import { entradasDoMes } from "@/modules/financeiro/entradas";
import { saidasDoMes } from "@/modules/financeiro/lancamentos";
import { limitesDoMes, mesAtual } from "@/modules/financeiro/mes";
import { camposComCustos } from "@/modules/precificacao/campos";
import { SimuladorForm } from "@/modules/precificacao/simulador-form";

export const metadata: Metadata = { title: "Simulador de hora clínica" };

export default async function Page() {
  const { supabase, workspace } = await requireWorkspace();
  const limites = limitesDoMes(mesAtual(workspace.timezone), workspace.timezone);
  const [previstos, sugestoes, atendimentos, pacotes, lancamentos] = await Promise.all([
    carregarCustosPrevistos(supabase),
    carregarSugestoesDoSimulador(supabase),
    carregarEntradasDoMes(supabase, limites),
    carregarPacotesDoMes(supabase, limites),
    carregarLancamentosDoMes(supabase, limites),
  ]);
  // Sublocação e entradas avulsas deste mês abatem os custos que as sessões precisam pagar.
  const porOrigem = entradasDoMes(atendimentos, limites, pacotes, {
    lancamentos,
    hoje: todayIn(workspace.timezone),
  }).previstoPorOrigem;
  // Saídas avulsas deste mês entram como uma linha à parte (dá para remover no simulador).
  const saidas = saidasDoMes(lancamentos, limites);
  const linhas = custosParaSimulador(previstos);
  if (saidas.total > 0) {
    linhas.push({ rotulo: "Saídas avulsas deste mês", valorMensal: saidas.total, origem: { tipo: "manual" } });
  }
  return (
    <SimuladorForm
      iniciais={camposComCustos(linhas, cents(porOrigem.sublocacao + porOrigem.avulsos))}
      custosDoCadastro={linhas.length > 0}
      sugestoes={{ ...sugestoes, sublocacaoDoMes: porOrigem.sublocacao, avulsasDoMes: porOrigem.avulsos }}
    />
  );
}
