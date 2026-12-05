import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, formatBRL } from "@/lib/format/money";
import { addDays, todayIn } from "@/modules/agenda/time";
import { carregarLancamentosDoMes, type LancamentoDaLista } from "@/modules/financeiro/dados";
import { LancamentoForm } from "@/modules/financeiro/lancamento-form";
import { rotuloDaCategoria, totaisAvulsos } from "@/modules/financeiro/lancamentos";
import { limitesDoMes, mesAtual, parseMes } from "@/modules/financeiro/mes";
import { NavegacaoDoMes } from "@/modules/financeiro/resumo-do-mes";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { Disclosure } from "@/ui/disclosure";
import { EmptyState } from "@/ui/empty-state";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Entradas e saídas avulsas" };

const diaCurto = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const rotuloDoDia = (d: string) => diaCurto.format(new Date(`${d}T12:00:00Z`)).replace(/\./g, "");

export default async function LancamentosPage({ searchParams }: PageProps<"/financeiro/lancamentos">) {
  const params = await searchParams;
  const { supabase, workspace } = await requireWorkspace();
  const tz = workspace.timezone;
  const atual = mesAtual(tz);
  const mes = parseMes(params.mes) ?? atual;
  const limites = limitesDoMes(mes, tz);
  const hoje = todayIn(tz);
  const direcaoInicial = params.tipo === "saida" ? "out" : "in";

  const [lancamentos, offices, accounts] = await Promise.all([
    carregarLancamentosDoMes(supabase, limites),
    supabase.from("offices").select("id, name").is("archived_at", null).order("name"),
    supabase.from("accounts").select("id, name, is_default").is("archived_at", null).order("name"),
  ]);
  const consultorios = offices.data ?? [];
  const contas = accounts.data ?? [];
  const nomeDaConta = new Map(contas.map((c) => [c.id, c.name]));
  const nomeDoConsultorio = new Map(consultorios.map((o) => [o.id, o.name]));
  const totais = totaisAvulsos(lancamentos, limites);

  // Agrupa por dia (a lista já vem do mais recente para o mais antigo).
  const porDia = new Map<string, LancamentoDaLista[]>();
  for (const l of lancamentos) porDia.set(l.occurred_on, [...(porDia.get(l.occurred_on) ?? []), l]);

  return (
    <div className="space-y-6">
      <PageHeader title="Entradas e saídas" eyebrow="Financeiro" back={{ href: "/financeiro", label: "Financeiro" }} />
      <p className="text-sm text-ink-muted">
        Para o dinheiro que não vem de um atendimento: aluguel de sala, material, um curso. Entradas somam no previsto e
        no recebido; saídas somam nos custos do mês. Custos fixos cadastrados já entram sozinhos.
      </p>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <Card className="min-w-0 lg:col-span-6">
          <section aria-labelledby="titulo-novo" id="novo" className="scroll-mt-20 space-y-4">
            <h2 id="titulo-novo" className="font-semibold">
              Novo lançamento
            </h2>
            <LancamentoForm
              consultorios={consultorios}
              contas={contas}
              hoje={hoje}
              ontem={addDays(hoje, -1)}
              direcaoInicial={direcaoInicial}
              autoFocus={params.novo === "1"}
            />
          </section>
        </Card>

        <section aria-labelledby="titulo-lista" className="min-w-0 space-y-4 lg:col-span-6">
          <h2 id="titulo-lista" className="sr-only">
            Lançamentos do mês
          </h2>
          <NavegacaoDoMes mes={mes} atual={atual} base="/financeiro/lancamentos" />
          <dl className="grid grid-cols-3 gap-2 text-sm">
            <Total
              rotulo="Entradas"
              valor={formatBRL(totais.entradas)}
              className={totais.entradas === 0 ? "text-ink-muted" : "text-positive"}
            />
            <Total rotulo="Saídas" valor={formatBRL(totais.saidas)} />
            <Total
              rotulo="Saldo"
              valor={totais.saldo < 0 ? `− ${formatBRL(cents(-totais.saldo))}` : formatBRL(totais.saldo)}
              className={totais.saldo < 0 ? "text-danger" : undefined}
            />
          </dl>

          {lancamentos.length === 0 ? (
            <EmptyState>Nenhum lançamento avulso neste mês.</EmptyState>
          ) : (
            <div className="space-y-5">
              {[...porDia].map(([dia, itens]) => (
                <section key={dia} aria-labelledby={`dia-${dia}`} className="space-y-2">
                  <h3 id={`dia-${dia}`} className="text-xs font-semibold text-ink-muted first-letter:uppercase">
                    {dia === hoje ? "Hoje" : rotuloDoDia(dia)}
                  </h3>
                  <ul className="space-y-2">
                    {itens.map((l) => (
                      <li key={l.id}>
                        <Disclosure
                          summary={
                            <ResumoDoLancamento
                              lancamento={l}
                              consultorio={l.office_id ? nomeDoConsultorio.get(l.office_id) : undefined}
                              conta={l.account_id ? nomeDaConta.get(l.account_id) : undefined}
                            />
                          }
                        >
                          <LancamentoForm
                            consultorios={consultorios}
                            contas={contas}
                            hoje={hoje}
                            ontem={addDays(hoje, -1)}
                            lancamento={l}
                          />
                        </Disclosure>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Total({ rotulo, valor, className }: { rotulo: string; valor: string; className?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-sunken px-3 py-2">
      <dt className="text-xs text-ink-muted">{rotulo}</dt>
      <dd className={cn("truncate font-semibold tabular-nums", className)}>{valor}</dd>
    </div>
  );
}

function ResumoDoLancamento({
  lancamento: l,
  consultorio,
  conta,
}: {
  lancamento: LancamentoDaLista;
  consultorio?: string;
  conta?: string;
}) {
  const entrada = l.direction === "in";
  const titulo = l.description ?? rotuloDaCategoria(l.direction, l.category) ?? (entrada ? "Entrada" : "Saída");
  const detalhe = [
    entrada ? "Entrada" : "Saída",
    l.description ? rotuloDaCategoria(l.direction, l.category) : null,
    consultorio,
    conta,
  ]
    .filter(Boolean)
    .join(" · ");
  const Icone = entrada ? ArrowDownLeft : ArrowUpRight;
  return (
    <span className="flex items-center gap-3">
      <span
        className={cn(
          "hidden size-9 shrink-0 items-center justify-center rounded-xl sm:flex",
          entrada ? "bg-positive-soft text-positive" : "bg-surface-sunken text-ink-muted",
        )}
      >
        <Icone aria-hidden className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-semibold break-words">{titulo}</span>
        <span className="block truncate text-xs text-ink-muted">{detalhe}</span>
      </span>
      <span className={cn("shrink-0 font-semibold tabular-nums", entrada ? "text-positive" : "text-ink")}>
        {entrada ? "+ " : "− "}
        {formatBRL(cents(l.amount_cents))}
      </span>
    </span>
  );
}
