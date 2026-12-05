import { Banknote, ChevronRight, CircleHelp, Landmark, Settings2, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, formatBRL } from "@/lib/format/money";
import { todayIn } from "@/modules/agenda/time";
import { carregarContas, carregarMovimentos } from "@/modules/contas/dados";
import { TIPO_DE_CONTA, type TipoDeConta } from "@/modules/contas/labels";
import { formatarSaldo, resumoDaConta, semConta } from "@/modules/contas/saldos";
import { limitesDoMes, mesAtual, mesParaTexto, parseMes } from "@/modules/financeiro/mes";
import { NavegacaoDoMes } from "@/modules/financeiro/resumo-do-mes";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { EmptyState } from "@/ui/empty-state";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Contas e conciliação" };

const ICONE: Record<TipoDeConta, typeof Landmark> = { bank: Landmark, wallet: Wallet, cash: Banknote };

export default async function ContasDoFinanceiroPage({ searchParams }: PageProps<"/financeiro/contas">) {
  const params = await searchParams;
  const { supabase, workspace } = await requireWorkspace();
  const tz = workspace.timezone;
  const atual = mesAtual(tz);
  const mes = parseMes(params.mes) ?? atual;
  const limites = limitesDoMes(mes, tz);
  const hoje = todayIn(tz);
  const periodo = { inicio: limites.primeiroDia, fimExclusivo: limites.primeiroDiaSeguinte };
  const mesNaUrl = `mes=${mesParaTexto(mes)}`;

  const contas = await carregarContas(supabase);
  const ativas = contas.filter((c) => !c.archived_at);

  if (contas.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Contas" eyebrow="Financeiro" back={{ href: "/financeiro", label: "Financeiro" }} />
        <EmptyState>
          Quer saber em qual banco cada pagamento caiu e conferir com o extrato? Cadastre suas contas. É opcional: o
          financeiro continua funcionando sem elas.
        </EmptyState>
        <Link
          href="/ajustes/contas"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-on-brand shadow-brand transition-all hover:bg-brand-strong active:scale-[0.97] sm:w-auto"
        >
          <Landmark aria-hidden className="size-4" /> Cadastrar contas
        </Link>
      </div>
    );
  }

  const desde = contas.reduce((min, c) => (c.opening_on < min ? c.opening_on : min), limites.primeiroDia);
  const movimentos = await carregarMovimentos(supabase, tz, desde);
  const resumos = contas.map((c) => ({ conta: c, resumo: resumoDaConta(c, movimentos, periodo, hoje) }));
  const visiveis = resumos.filter((r) => !r.conta.archived_at || r.resumo.quantidadeNoPeriodo > 0);
  const totalHoje = resumos.filter((r) => !r.conta.archived_at).reduce((soma, r) => soma + r.resumo.saldoHoje, 0);
  const aConferir = resumos.reduce((soma, r) => soma + r.resumo.aConferir, 0);
  const soltos = semConta(movimentos, periodo);
  const valorSoltos = soltos.reduce((s, m) => s + (m.direcao === "in" ? m.valor : -m.valor), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Contas" eyebrow="Financeiro" back={{ href: "/financeiro", label: "Financeiro" }}>
        <Link
          href="/ajustes/contas"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-brand underline-offset-4 hover:underline"
        >
          <Settings2 aria-hidden className="size-4" /> Cadastrar e editar
        </Link>
      </PageHeader>

      <Card className="space-y-1">
        <h2 className="text-sm font-semibold text-ink-muted">Saldo somado hoje</h2>
        <p className={cn("text-3xl font-bold tabular-nums", totalHoje < 0 && "text-danger")}>
          {formatarSaldo(totalHoje)}
        </p>
        <p className="text-sm text-ink-muted">
          {ativas.length} {ativas.length === 1 ? "conta ativa" : "contas ativas"}
          {aConferir > 0
            ? ` · ${aConferir} ${aConferir === 1 ? "movimento a conferir" : "movimentos a conferir"}`
            : " · tudo conferido"}
        </p>
      </Card>

      <NavegacaoDoMes mes={mes} atual={atual} base="/financeiro/contas" />

      <ul className="grid gap-3 lg:grid-cols-2">
        {visiveis.map(({ conta, resumo }) => {
          const Icone = ICONE[conta.kind];
          return (
            <li key={conta.id} className="min-w-0">
              <Link href={`/financeiro/contas/${conta.id}?${mesNaUrl}`} className="block rounded-card">
                <Card className="space-y-3 transition-shadow hover:shadow-raised-sm">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                      <Icone aria-hidden className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{conta.name}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        {[TIPO_DE_CONTA[conta.kind].rotulo, conta.bank, conta.archived_at ? "arquivada" : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-xs text-ink-muted">Saldo hoje</span>
                      <span
                        className={cn(
                          "block font-bold tabular-nums",
                          resumo.saldoHoje < 0 ? "text-danger" : "text-ink",
                        )}
                      >
                        {formatarSaldo(resumo.saldoHoje)}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
                  </div>
                  <dl className="grid grid-cols-3 gap-2 text-sm">
                    <div className="min-w-0 rounded-xl bg-surface-sunken px-3 py-2">
                      <dt className="text-xs text-ink-muted">Entrou</dt>
                      <dd
                        className={cn(
                          "truncate font-semibold tabular-nums",
                          resumo.entradasNoPeriodo === 0 ? "text-ink-muted" : "text-positive",
                        )}
                      >
                        {formatBRL(resumo.entradasNoPeriodo)}
                      </dd>
                    </div>
                    <div className="min-w-0 rounded-xl bg-surface-sunken px-3 py-2">
                      <dt className="text-xs text-ink-muted">Saiu</dt>
                      <dd className="truncate font-semibold tabular-nums">{formatBRL(resumo.saidasNoPeriodo)}</dd>
                    </div>
                    <div className="min-w-0 rounded-xl bg-surface-sunken px-3 py-2">
                      <dt className="text-xs text-ink-muted">A conferir</dt>
                      <dd
                        className={cn(
                          "truncate font-semibold tabular-nums",
                          resumo.aConferir > 0 ? "text-brand" : "text-positive",
                        )}
                      >
                        {resumo.aConferir > 0 ? resumo.aConferir : "Nada"}
                      </dd>
                    </div>
                  </dl>
                </Card>
              </Link>
            </li>
          );
        })}
      </ul>

      {soltos.length > 0 && (
        <Link href={`/financeiro/contas/sem-conta?${mesNaUrl}`} className="block rounded-card">
          <Card className="flex items-center gap-3 transition-shadow hover:shadow-raised-sm">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-ink-muted">
              <CircleHelp aria-hidden className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">
                {soltos.length} {soltos.length === 1 ? "movimento sem conta" : "movimentos sem conta"} no mês
              </span>
              <span className="block text-sm text-ink-muted">
                {formatarSaldo(cents(valorSoltos))} · toque para dizer de qual conta é cada um
              </span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
          </Card>
        </Link>
      )}

      <p className="text-xs text-ink-muted">
        O saldo soma atendimentos e pacotes pagos (valor líquido, depois da taxa do canal) e as entradas e saídas
        avulsas de cada conta. Custos fixos cadastrados são previsão e ainda não entram no saldo.
      </p>
    </div>
  );
}
