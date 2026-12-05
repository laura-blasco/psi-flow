import { Building2, CalendarPlus, Check, ChevronRight, Compass, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, formatBRL } from "@/lib/format/money";
import { DayList, type AgendaRow } from "@/modules/agenda/day-list";
import { firstStepsDone, toReceive } from "@/modules/agenda/painel";
import { APPOINTMENT_COLUMNS } from "@/modules/agenda/queries";
import { carregarOpcoesDePagamento } from "@/modules/contas/dados";
import { addDays, formatDayLabel, todayIn, zonedToInstant } from "@/modules/agenda/time";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";

export const metadata: Metadata = { title: "Painel" };

const FIRST_STEPS = [
  {
    key: "offices",
    href: "/ajustes/consultorios",
    icon: Building2,
    title: "Cadastre seu consultório",
    text: "Onde você atende e quanto custa manter cada espaço.",
  },
  {
    key: "patients",
    href: "/pacientes",
    icon: UserPlus,
    title: "Adicione pacientes",
    text: "Só o nome já basta. O resto você completa quando quiser.",
  },
  {
    key: "appointments",
    href: "/agenda/nova",
    icon: CalendarPlus,
    title: "Marque o primeiro atendimento",
    text: "Avulsa ou vinculada a um paciente, em poucos toques.",
  },
] as const;

export default async function PainelPage() {
  const { user, supabase, workspace } = await requireWorkspace();
  const tz = workspace.timezone;
  const firstName = user.name.split(" ")[0];
  const today = todayIn(tz);
  const in30 = addDays(today, 30);

  const [todayRes, pendingRes, offices, patients, appointments, pendingPackages, pagamento] = await Promise.all([
    supabase
      .from("appointments")
      .select(APPOINTMENT_COLUMNS)
      .gte("starts_at", zonedToInstant(today, "00:00", tz).toISOString())
      .lt("starts_at", zonedToInstant(addDays(today, 1), "00:00", tz).toISOString())
      .order("starts_at"),
    supabase
      .from("appointments")
      .select("status, net_cents, paid_at, expected_payment_on, package_id")
      .is("paid_at", null)
      .in("status", ["scheduled", "done"])
      .lte("expected_payment_on", in30),
    supabase.from("offices").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("patients").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("appointments").select("id", { count: "exact", head: true }),
    // Pacotes vendidos e não pagos também estão a receber (uma entrada só).
    supabase
      .from("packages")
      .select("net_cents, paid_at, expected_payment_on")
      .is("paid_at", null)
      .is("cancelled_at", null)
      .lte("expected_payment_on", in30),
    carregarOpcoesDePagamento(supabase),
  ]);

  const todayRows: AgendaRow[] = todayRes.data ?? [];
  const pending = toReceive(
    [...(pendingRes.data ?? []), ...(pendingPackages.data ?? []).map((p) => ({ ...p, status: "done" as const }))],
    today,
    in30,
  );
  const done = firstStepsDone({
    offices: offices.count ?? 0,
    patients: patients.count ?? 0,
    appointments: appointments.count ?? 0,
  });
  const allDone = done.offices && done.patients && done.appointments;
  const active = todayRows.filter((r) => r.status !== "cancelled");
  const cancelled = todayRows.length - active.length;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <p className="text-sm font-medium text-ink-muted first-letter:uppercase">{formatDayLabel(today)}</p>
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight sm:text-3xl">Olá, {firstName}</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <section aria-labelledby="hoje" className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <h2 id="hoje" className="text-lg font-bold">
              Hoje
              {cancelled > 0 ? (
                // Com cancelados, o contador separa os dois: "1 ativo · 1 cancelado".
                <span className="font-semibold">
                  : {active.length} {active.length === 1 ? "ativo" : "ativos"}
                  <span className="text-base font-medium text-ink-muted">
                    {" "}
                    · {cancelled} {cancelled === 1 ? "cancelado" : "cancelados"}
                  </span>
                </span>
              ) : active.length ? (
                `: ${active.length} ${active.length === 1 ? "atendimento" : "atendimentos"}`
              ) : (
                ""
              )}
            </h2>
            <Link
              href={`/agenda?dia=${today}`}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-brand"
            >
              Agenda <ChevronRight aria-hidden className="size-4" />
            </Link>
          </div>
          <DayList
            rows={todayRows}
            timeZone={tz}
            day={today}
            emptyText="Nenhum atendimento hoje. Aproveite!"
            pagamento={pagamento}
          />
        </section>

        <div className="space-y-6 lg:col-span-5">
          <Card className="space-y-3">
            <h2 className="text-base font-bold text-ink">A receber</h2>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-ink-muted">Em atraso</dt>
                <dd className={cn("text-xl font-bold tabular-nums", pending.overdue > 0 && "text-danger")}>
                  {formatBRL(cents(pending.overdue))}
                </dd>
                {pending.overdueCount > 0 && (
                  <dd className="text-xs text-ink-muted">
                    {pending.overdueCount} {pending.overdueCount === 1 ? "atendimento" : "atendimentos"}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Próximos 30 dias</dt>
                <dd className="text-xl font-bold tabular-nums">{formatBRL(cents(pending.upcoming))}</dd>
              </div>
            </dl>
            <p className="text-xs text-ink-muted">
              Valores líquidos, já sem as taxas dos canais. Marque “Pago” no atendimento quando o dinheiro entrar.
            </p>
            <Link
              href="/financeiro"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand"
            >
              Resumo do mês <ChevronRight aria-hidden className="size-4" />
            </Link>
          </Card>

          <Link href="/negocio" className="block rounded-card">
            <Card className="flex items-center gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Compass aria-hidden className="size-5" />
              </span>
              <span className="flex-1 space-y-1">
                <span className="block font-semibold">Estrutura do negócio</span>
                <span className="block text-sm text-ink-muted">
                  Quanto quer receber e quanto quer trabalhar: monte o plano do mês.
                </span>
              </span>
              <ChevronRight aria-hidden className="size-5 text-ink-muted" />
            </Card>
          </Link>

          {!allDone && (
            <section aria-labelledby="primeiros-passos" className="space-y-3">
              <h2 id="primeiros-passos" className="text-sm font-semibold text-ink-muted">
                Primeiros passos
              </h2>
              <ul className="space-y-3">
                {FIRST_STEPS.map(({ key, href, icon: Icon, title, text }) => (
                  <li key={key}>
                    <Link href={href} className="block rounded-card">
                      <Card className={cn("flex items-start gap-4", done[key] && "opacity-70")}>
                        <span
                          className={cn(
                            "flex size-11 shrink-0 items-center justify-center rounded-lg ring-1 ring-hairline ring-inset",
                            done[key] ? "bg-positive text-on-brand" : "bg-surface text-brand",
                          )}
                        >
                          {done[key] ? (
                            <Check aria-label="Feito" className="size-5" />
                          ) : (
                            <Icon aria-hidden className="size-5" />
                          )}
                        </span>
                        <span className="space-y-1">
                          <span className={cn("block font-semibold", done[key] && "line-through")}>{title}</span>
                          <span className="block text-sm text-ink-muted">{text}</span>
                        </span>
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
