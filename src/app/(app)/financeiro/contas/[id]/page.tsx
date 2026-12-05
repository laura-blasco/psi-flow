import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, formatBRL } from "@/lib/format/money";
import { todayIn } from "@/modules/agenda/time";
import { ConferirButton } from "@/modules/contas/conferir-button";
import { carregarContas, carregarMovimentos, descreverMovimentos, type Descricao } from "@/modules/contas/dados";
import { TIPO_DE_CONTA } from "@/modules/contas/labels";
import { MoverForm } from "@/modules/contas/mover-form";
import { extratoDaConta, formatarSaldo, semConta, type Movimento } from "@/modules/contas/saldos";
import { limitesDoMes, mesAtual, parseMes } from "@/modules/financeiro/mes";
import { NavegacaoDoMes } from "@/modules/financeiro/resumo-do-mes";
import { cn } from "@/ui/cn";
import { EmptyState } from "@/ui/empty-state";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Extrato da conta" };

const SEM_CONTA = "sem-conta";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const diaCurto = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const rotuloDoDia = (d: string) => diaCurto.format(new Date(`${d}T12:00:00Z`)).replace(/\./g, "");

type Linha = Movimento & { saldoDepois: number | null };

export default async function ExtratoPage({ params, searchParams }: PageProps<"/financeiro/contas/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (id !== SEM_CONTA && !UUID.test(id)) notFound();

  const { supabase, workspace } = await requireWorkspace();
  const tz = workspace.timezone;
  const atual = mesAtual(tz);
  const mes = parseMes(query.mes) ?? atual;
  const limites = limitesDoMes(mes, tz);
  const hoje = todayIn(tz);
  const periodo = { inicio: limites.primeiroDia, fimExclusivo: limites.primeiroDiaSeguinte };

  const contas = await carregarContas(supabase);
  const conta = id === SEM_CONTA ? null : contas.find((c) => c.id === id);
  if (conta === undefined) notFound();
  const ativas = contas.filter((c) => !c.archived_at);

  const desde = conta && conta.opening_on < limites.primeiroDia ? conta.opening_on : limites.primeiroDia;
  const movimentos = await carregarMovimentos(supabase, tz, desde);

  const extrato = conta ? extratoDaConta(conta, movimentos, periodo, hoje) : null;
  const linhas: Linha[] = extrato
    ? extrato.linhas
    : semConta(movimentos, periodo)
        .sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0))
        .map((m) => ({ ...m, saldoDepois: null }));
  const descricoes = await descreverMovimentos(supabase, linhas);

  // Mais recente primeiro, agrupado por dia (o saldo corrido já foi calculado em ordem).
  const porDia = new Map<string, Linha[]>();
  for (const l of [...linhas].reverse()) porDia.set(l.dia, [...(porDia.get(l.dia) ?? []), l]);

  const titulo = conta ? conta.name : "Sem conta";
  const base = `/financeiro/contas/${id}`;

  return (
    <div className="space-y-6">
      <PageHeader title={titulo} eyebrow="Extrato" back={{ href: "/financeiro/contas", label: "Contas" }} />
      {conta ? (
        <p className="text-sm text-ink-muted">
          {[TIPO_DE_CONTA[conta.kind].rotulo, conta.bank, conta.archived_at ? "arquivada" : null]
            .filter(Boolean)
            .join(" · ")}
          . Toque em <strong className="font-semibold text-ink">Conferir</strong> em cada movimento que já bateu com o
          extrato do banco.
        </p>
      ) : (
        <p className="text-sm text-ink-muted">
          Pagamentos e lançamentos do mês que ainda não têm conta. Abra cada um e escolha de qual conta ele é.
        </p>
      )}

      <NavegacaoDoMes mes={mes} atual={atual} base={base} />

      {extrato && (
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <Total
            rotulo="Saldo no início"
            valor={formatarSaldo(extrato.saldoInicial)}
            negativo={extrato.saldoInicial < 0}
          />
          <Total
            rotulo="Entrou"
            valor={formatBRL(extrato.entradas)}
            className={extrato.entradas === 0 ? "text-ink-muted" : "text-positive"}
          />
          <Total rotulo="Saiu" valor={formatBRL(extrato.saidas)} />
          <Total
            rotulo={mes.ano === atual.ano && mes.mes === atual.mes ? "Saldo hoje" : "Saldo no fim"}
            valor={formatarSaldo(extrato.saldoFinal)}
            negativo={extrato.saldoFinal < 0}
          />
        </dl>
      )}

      {extrato && linhas.length > 0 && (
        <p className="text-sm text-ink-muted" aria-live="polite">
          {extrato.conferidos === linhas.length
            ? "Tudo conferido neste mês."
            : `${extrato.conferidos} de ${linhas.length} conferidos neste mês.`}
        </p>
      )}

      {linhas.length === 0 ? (
        <EmptyState>
          {conta ? "Nenhum movimento nesta conta neste mês." : "Tudo certo: nenhum movimento sem conta neste mês."}
        </EmptyState>
      ) : (
        <div className="space-y-5">
          {[...porDia].map(([dia, itens]) => (
            <section key={dia} aria-labelledby={`dia-${dia}`} className="space-y-2">
              <h2 id={`dia-${dia}`} className="text-xs font-semibold text-ink-muted first-letter:uppercase">
                {dia === hoje ? "Hoje" : rotuloDoDia(dia)}
                {dia > hoje && " · previsto"}
              </h2>
              <ul className="space-y-2">
                {itens.map((l) => (
                  <li key={`${l.origem}-${l.id}`}>
                    <LinhaDoExtrato
                      linha={l}
                      descricao={descricoes.get(l.id)}
                      futuro={l.dia > hoje}
                      podeConferir={Boolean(conta)}
                      contaAtual={conta?.id ?? null}
                      contas={ativas}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {conta && (
        <p className="text-xs text-ink-muted">
          Algum pagamento caiu em outra conta? Abra o movimento e troque a conta. Trocar de conta desfaz o “conferido”.{" "}
          <Link
            href="/financeiro/contas/sem-conta"
            className="font-medium text-brand underline-offset-4 hover:underline"
          >
            Ver movimentos sem conta
          </Link>
        </p>
      )}
    </div>
  );
}

function Total({
  rotulo,
  valor,
  className,
  negativo,
}: {
  rotulo: string;
  valor: string;
  className?: string;
  negativo?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-sunken px-3 py-2">
      <dt className="text-xs text-ink-muted">{rotulo}</dt>
      <dd className={cn("truncate font-semibold tabular-nums", negativo && "text-danger", className)}>{valor}</dd>
    </div>
  );
}

function LinhaDoExtrato({
  linha: l,
  descricao,
  futuro,
  podeConferir,
  contaAtual,
  contas,
}: {
  linha: Linha;
  descricao?: Descricao;
  futuro: boolean;
  podeConferir: boolean;
  contaAtual: string | null;
  contas: readonly { id: string; name: string }[];
}) {
  const entrada = l.direcao === "in";
  const Icone = entrada ? ArrowDownLeft : ArrowUpRight;
  return (
    <div
      className={cn("rounded-card border border-hairline shadow-raised", l.conferido ? "bg-surface/70" : "bg-surface")}
    >
      <div className="flex items-center gap-2 py-2 pr-3 pl-1 sm:pl-2">
        <details className="group min-w-0 flex-1">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-1 hover:bg-surface-sunken/60 [&::-webkit-details-marker]:hidden">
            <span
              className={cn(
                "hidden size-9 shrink-0 items-center justify-center rounded-xl sm:flex",
                entrada ? "bg-positive-soft text-positive" : "bg-surface-sunken text-ink-muted",
              )}
            >
              <Icone aria-hidden className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 font-semibold break-words">{descricao?.titulo ?? "Movimento"}</span>
              <span className="block truncate text-xs text-ink-muted">
                {descricao?.detalhe}
                {futuro && " · ainda não aconteceu"}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className={cn("block font-semibold tabular-nums", entrada ? "text-positive" : "text-ink")}>
                {entrada ? "+ " : "− "}
                {formatBRL(cents(l.valor))}
              </span>
              {l.saldoDepois !== null && (
                <span className="block text-xs text-ink-muted tabular-nums">saldo {formatarSaldo(l.saldoDepois)}</span>
              )}
            </span>
          </summary>
          <div className="space-y-3 px-3 pt-2 pb-3">
            <MoverForm origem={l.origem} id={l.id} contaAtual={contaAtual} contas={contas} />
            {descricao?.href && (
              <Link
                href={descricao.href}
                className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
              >
                {l.origem === "atendimento"
                  ? "Abrir atendimento"
                  : l.origem === "pacote"
                    ? "Ver pacotes"
                    : "Ver lançamentos"}
              </Link>
            )}
          </div>
        </details>
        {podeConferir && !futuro && <ConferirButton origem={l.origem} id={l.id} conferido={l.conferido} />}
      </div>
    </div>
  );
}
