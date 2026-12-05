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
import { limitesDoMes, mesAtual, somarMeses } from "@/modules/financeiro/mes";
import { carregarServicosComMedias } from "@/modules/planejamento/dados";
import { CAMPOS_INICIAIS, camposComCustos, camposComServicos } from "@/modules/precificacao/campos";
import { SimuladorForm } from "@/modules/precificacao/simulador-form";

export const metadata: Metadata = { title: "Simulador de hora clínica" };

export default async function Page() {
  const { supabase, workspace } = await requireWorkspace();
  const mes = mesAtual(workspace.timezone);
  const limites = limitesDoMes(mes, workspace.timezone);
  // Serviços com a média dos últimos 3 meses (mesma conta do planejador de investimentos).
  const tresMeses = [-2, -1, 0].map((d) => limitesDoMes(somarMeses(mes, d), workspace.timezone));
  const [servicos, previstos, sugestoes, atendimentos, pacotes, lancamentos] = await Promise.all([
    carregarServicosComMedias(supabase, tresMeses),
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
  // Com sublocação entre os serviços, ela sai das "outras entradas" para não contar duas vezes.
  const sublocacaoNosServicos = camposComServicos(CAMPOS_INICIAIS, servicos).outros.some(
    (o) => o.tipo === "sublocacao",
  );
  const sublocacaoDoMes = sublocacaoNosServicos ? 0 : porOrigem.sublocacao;
  const iniciais = camposComServicos(camposComCustos(linhas, cents(sublocacaoDoMes + porOrigem.avulsos)), servicos);
  return (
    <SimuladorForm
      iniciais={iniciais}
      custosDoCadastro={linhas.length > 0}
      servicos={servicos}
      sugestoes={{ ...sugestoes, sublocacaoDoMes, avulsasDoMes: porOrigem.avulsos }}
    />
  );
}
