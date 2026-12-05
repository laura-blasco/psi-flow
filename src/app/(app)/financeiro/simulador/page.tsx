import type { Metadata } from "next";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { custosParaSimulador } from "@/modules/financeiro/custos";
import {
  carregarCustosPrevistos,
  carregarEntradasDoMes,
  carregarPacotesDoMes,
  carregarSugestoesDoSimulador,
} from "@/modules/financeiro/dados";
import { entradasDoMes } from "@/modules/financeiro/entradas";
import { limitesDoMes, mesAtual } from "@/modules/financeiro/mes";
import { camposComCustos } from "@/modules/precificacao/campos";
import { SimuladorForm } from "@/modules/precificacao/simulador-form";

export const metadata: Metadata = { title: "Simulador de hora clínica" };

export default async function Page() {
  const { supabase, workspace } = await requireWorkspace();
  const limites = limitesDoMes(mesAtual(workspace.timezone), workspace.timezone);
  const [previstos, sugestoes, atendimentos, pacotes] = await Promise.all([
    carregarCustosPrevistos(supabase),
    carregarSugestoesDoSimulador(supabase),
    carregarEntradasDoMes(supabase, limites),
    carregarPacotesDoMes(supabase, limites),
  ]);
  // Sublocação prevista neste mês abate os custos que as sessões precisam pagar.
  const sublocacao = entradasDoMes(atendimentos, limites, pacotes).previstoPorOrigem.sublocacao;
  const linhas = custosParaSimulador(previstos);
  return (
    <SimuladorForm
      iniciais={camposComCustos(linhas, sublocacao)}
      custosDoCadastro={linhas.length > 0}
      sugestoes={{ ...sugestoes, sublocacaoDoMes: sublocacao }}
    />
  );
}
