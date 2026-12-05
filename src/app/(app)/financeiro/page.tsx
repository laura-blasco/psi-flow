import { Calculator, ChevronRight, Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { carregarCustosPrevistos, carregarEntradasDoMes, carregarPacotesDoMes } from "@/modules/financeiro/dados";
import { entradasDoMes } from "@/modules/financeiro/entradas";
import { limitesDoMes, mesAtual, parseMes } from "@/modules/financeiro/mes";
import { resumoDoMes } from "@/modules/financeiro/resumo";
import { CartaoEntradas, CartaoResumo, NavegacaoDoMes, PorConsultorio } from "@/modules/financeiro/resumo-do-mes";
import { Card } from "@/ui/card";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Financeiro" };

export default async function FinanceiroPage({ searchParams }: PageProps<"/financeiro">) {
  const params = await searchParams;
  const { supabase, workspace } = await requireWorkspace();
  const atual = mesAtual(workspace.timezone);
  const mes = parseMes(params.mes) ?? atual;
  const limites = limitesDoMes(mes, workspace.timezone);

  const [custos, atendimentos, pacotes] = await Promise.all([
    carregarCustosPrevistos(supabase),
    carregarEntradasDoMes(supabase, limites),
    carregarPacotesDoMes(supabase, limites),
  ]);
  const entradas = entradasDoMes(atendimentos, limites, pacotes);
  const resumo = resumoDoMes(custos, entradas);
  const temEntradas = atendimentos.length > 0 || pacotes.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Financeiro" eyebrow="Resumo do mês" />
      <NavegacaoDoMes mes={mes} atual={atual} />

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <CartaoResumo resumo={resumo} temEntradas={temEntradas} />
          <PorConsultorio resumo={resumo} custos={custos} temEntradas={temEntradas} />
        </div>
        <div className="min-w-0 space-y-6 lg:col-span-5">
          <CartaoEntradas entradas={temEntradas ? entradas : null} />
          <Link href="/financeiro/pacotes" className="block rounded-card">
            <Card className="flex items-center gap-4 transition-shadow hover:shadow-raised-sm">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Package aria-hidden className="size-5" />
              </span>
              <span className="flex-1 space-y-1">
                <span className="block font-semibold">Pacotes vendidos</span>
                <span className="block text-sm text-ink-muted">
                  Quantos encontros cada pacote já usou e quais faltam receber.
                </span>
              </span>
              <ChevronRight aria-hidden className="size-5 text-ink-muted" />
            </Card>
          </Link>
          <Link href="/financeiro/simulador" className="block rounded-card">
            <Card className="flex items-center gap-4 transition-shadow hover:shadow-raised-sm">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-on-brand">
                <Calculator aria-hidden className="size-5" />
              </span>
              <span className="flex-1 space-y-1">
                <span className="block font-semibold">Simulador de hora clínica</span>
                <span className="block text-sm text-ink-muted">
                  Quanto cobrar por sessão para pagar esses custos e chegar na sua meta.
                </span>
              </span>
              <ChevronRight aria-hidden className="size-5 text-ink-muted" />
            </Card>
          </Link>
        </div>
      </div>
    </div>
  );
}
