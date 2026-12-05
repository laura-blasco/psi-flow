import type { Metadata } from "next";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { EstruturaForm } from "@/modules/estrutura/estrutura-form";
import { carregarCustosPrevistos } from "@/modules/financeiro/dados";
import { limitesDoMes, mesAtual, somarMeses } from "@/modules/financeiro/mes";
import { carregarServicosComMedias } from "@/modules/planejamento/dados";

export const metadata: Metadata = { title: "Estrutura do negócio" };

/**
 * Estrutura do negócio: meta, serviços e horas numa tela, com o plano ao vivo.
 * Só lê serviços (com a média de 3 meses) e custos fixos; nada é salvo.
 */
export default async function Page() {
  const { supabase, workspace } = await requireWorkspace();
  const mes = mesAtual(workspace.timezone);
  const tresMeses = [-2, -1, 0].map((d) => limitesDoMes(somarMeses(mes, d), workspace.timezone));
  const [servicos, previstos] = await Promise.all([
    carregarServicosComMedias(supabase, tresMeses),
    carregarCustosPrevistos(supabase),
  ]);
  return <EstruturaForm servicos={servicos} custosFixosMes={previstos.total} />;
}
