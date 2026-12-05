import {
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  ChevronRight,
  Compass,
  Landmark,
  ListOrdered,
  Package,
  PiggyBank,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { todayIn } from "@/modules/agenda/time";
import {
  carregarCustosPrevistos,
  carregarEntradasDoMes,
  carregarLancamentosDoMes,
  carregarPacotesDoMes,
} from "@/modules/financeiro/dados";
import { entradasDoMes } from "@/modules/financeiro/entradas";
import { custosComSaidas, saidasDoMes } from "@/modules/financeiro/lancamentos";
import { limitesDoMes, mesAtual, mesParaTexto, parseMes } from "@/modules/financeiro/mes";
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

  const [custosFixos, atendimentos, pacotes, lancamentos, contas] = await Promise.all([
    carregarCustosPrevistos(supabase),
    carregarEntradasDoMes(supabase, limites),
    carregarPacotesDoMes(supabase, limites),
    carregarLancamentosDoMes(supabase, limites),
    supabase.from("accounts").select("id", { count: "exact", head: true }).is("archived_at", null),
  ]);
  const temContas = (contas.count ?? 0) > 0;
  const saidas = saidasDoMes(lancamentos, limites);
  const custos = custosComSaidas(custosFixos, saidas);
  const entradas = entradasDoMes(atendimentos, limites, pacotes, { lancamentos, hoje: todayIn(workspace.timezone) });
  const resumo = resumoDoMes(custos, entradas);
  const temEntradas = atendimentos.length > 0 || pacotes.length > 0 || entradas.previstoPorOrigem.avulsos > 0;
  const mesNaUrl = `mes=${mesParaTexto(mes)}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Financeiro" eyebrow="Resumo do mês" />
      <NavegacaoDoMes mes={mes} atual={atual} />

      <section aria-labelledby="titulo-lancar" className="space-y-2">
        <h2 id="titulo-lancar" className="sr-only">
          Lançar entrada ou saída avulsa
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
          <Link
            href="/financeiro/lancamentos?tipo=entrada&novo=1#novo"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-on-brand shadow-brand transition-all hover:bg-brand-strong active:scale-[0.97]"
          >
            <ArrowDownLeft aria-hidden className="size-4" /> Lançar entrada
          </Link>
          <Link
            href="/financeiro/lancamentos?tipo=saida&novo=1#novo"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-surface-raised px-5 text-sm font-semibold text-brand shadow-raised-sm ring-1 ring-hairline transition-all ring-inset hover:text-brand-strong active:scale-[0.97]"
          >
            <ArrowUpRight aria-hidden className="size-4" /> Lançar saída
          </Link>
          <Link
            href={`/financeiro/lancamentos?${mesNaUrl}`}
            className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-brand underline-offset-4 hover:underline sm:ml-auto"
          >
            <ListOrdered aria-hidden className="size-4" />
            {lancamentos.length > 0
              ? `Ver ${lancamentos.length} ${lancamentos.length === 1 ? "lançamento avulso" : "lançamentos avulsos"} do mês`
              : "Entradas e saídas avulsas do mês"}
          </Link>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <CartaoResumo resumo={resumo} temEntradas={temEntradas} saidasAvulsas={saidas.total} />
          <PorConsultorio resumo={resumo} custos={custos} temEntradas={temEntradas} />
        </div>
        <div className="min-w-0 space-y-6 lg:col-span-5">
          <CartaoEntradas entradas={temEntradas ? entradas : null} />
          <Link href={`/financeiro/contas?${mesNaUrl}`} className="block rounded-card">
            <Card className="flex items-center gap-4 transition-shadow hover:shadow-raised-sm">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Landmark aria-hidden className="size-5" />
              </span>
              <span className="flex-1 space-y-1">
                <span className="block font-semibold">Contas e conciliação</span>
                <span className="block text-sm text-ink-muted">
                  {temContas
                    ? "Saldo de cada banco e caixa, e o que já foi conferido no extrato."
                    : "Opcional: saiba em qual banco cada pagamento caiu e confira com o extrato."}
                </span>
              </span>
              <ChevronRight aria-hidden className="size-5 text-ink-muted" />
            </Card>
          </Link>
          <Link href="/financeiro/pacotes" className="block rounded-card">
            <Card className="flex items-center gap-4 transition-shadow hover:shadow-raised-sm">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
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
          <Link href="/negocio" className="block rounded-card">
            <Card className="flex items-center gap-4 transition-shadow hover:shadow-raised-sm">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand text-on-brand">
                <Compass aria-hidden className="size-5" />
              </span>
              <span className="flex-1 space-y-1">
                <span className="block font-semibold">Estrutura do negócio</span>
                <span className="block text-sm text-ink-muted">
                  Sua meta, seus serviços e suas horas: o plano do mês fecha ou não?
                </span>
              </span>
              <ChevronRight aria-hidden className="size-5 text-ink-muted" />
            </Card>
          </Link>
          <Link href="/financeiro/simulador" className="block rounded-card">
            <Card className="flex items-center gap-4 transition-shadow hover:shadow-raised-sm">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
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
          <Link href="/financeiro/planejar" className="block rounded-card">
            <Card className="flex items-center gap-4 transition-shadow hover:shadow-raised-sm">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <PiggyBank aria-hidden className="size-5" />
              </span>
              <span className="flex-1 space-y-1">
                <span className="block font-semibold">Planejar um investimento</span>
                <span className="block text-sm text-ink-muted">
                  Testes, curso ou equipamento: em quanto tempo se paga e quanto reajustar.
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
