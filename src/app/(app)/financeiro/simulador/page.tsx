import type { Metadata } from "next";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { custosParaSimulador } from "@/modules/financeiro/custos";
import { carregarCustosPrevistos, carregarSugestoesDoSimulador } from "@/modules/financeiro/dados";
import { camposComCustos } from "@/modules/precificacao/campos";
import { SimuladorForm } from "@/modules/precificacao/simulador-form";

export const metadata: Metadata = { title: "Simulador de hora clínica" };

export default async function Page() {
  const { supabase } = await requireWorkspace();
  const [previstos, sugestoes] = await Promise.all([
    carregarCustosPrevistos(supabase),
    carregarSugestoesDoSimulador(supabase),
  ]);
  const linhas = custosParaSimulador(previstos);
  return (
    <SimuladorForm iniciais={camposComCustos(linhas)} custosDoCadastro={linhas.length > 0} sugestoes={sugestoes} />
  );
}
