import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, formatBRL } from "@/lib/format/money";
import { activeCount, atendimentosLabel, groupByDay } from "@/modules/agenda/calendario";
import { carregarOpcoesDePagamento } from "@/modules/contas/dados";
import { DayList, type AgendaRow, type BusyBlock } from "@/modules/agenda/day-list";
import { MonthCalendar } from "@/modules/agenda/month-calendar";
import { APPOINTMENT_COLUMNS } from "@/modules/agenda/queries";
import { KeyboardShortcuts, ShortcutHint } from "@/modules/agenda/shortcuts";
import { weekSummary } from "@/modules/agenda/status";
import {
  addDays,
  addMonths,
  formatDayLabel,
  formatMonthLabel,
  formatWeekLabel,
  instantToZoned,
  isLocalDate,
  isWeekend,
  monthGridRange,
  sameMonth,
  todayIn,
  weekDays,
  weekRange,
  weekdayShort,
} from "@/modules/agenda/time";
import { VIEW_COOKIE, ViewSwitch, type AgendaView } from "@/modules/agenda/view-switch";
import { cn } from "@/ui/cn";
import { PageHeader } from "@/ui/page-header";
import { ToastFromQuery } from "@/ui/toast";

export const metadata: Metadata = { title: "Agenda" };

const AVISOS = {
  marcada: "Atendimento marcado.",
  serie: "Atendimentos recorrentes marcados.",
  "marcada-paciente": "Atendimento marcado e paciente cadastrada. Complete o perfil quando quiser.",
  "serie-paciente": "Atendimentos marcados e paciente cadastrada. Complete o perfil quando quiser.",
  "serie-cancelada": "Atendimentos da série cancelados.",
  apagada: "Atendimento apagado.",
};

const navButton =
  "flex size-11 items-center justify-center rounded-xl border border-hairline bg-surface text-ink shadow-raised-sm transition-colors hover:bg-surface-raised hover:text-brand";

export default async function AgendaPage({ searchParams }: PageProps<"/agenda">) {
  const params = await searchParams;
  const ctx = await requireWorkspace();
  const { supabase, workspace } = ctx;
  const tz = workspace.timezone;

  const today = todayIn(tz);
  const day = typeof params.dia === "string" && isLocalDate(params.dia) ? params.dia : today;
  // Visão: a do endereço; senão a última usada neste aparelho; senão a semana.
  const saved = (await cookies()).get(VIEW_COOKIE)?.value;
  const view: AgendaView =
    params.ver === "mes" || params.ver === "semana" ? params.ver : saved === "mes" ? "mes" : "semana";
  const isMonth = view === "mes";
  const days = weekDays(day);
  const { from, to } = isMonth ? monthGridRange(day, tz) : weekRange(day, tz);

  const [{ data }, pagamento] = await Promise.all([
    supabase
      .from("appointments")
      .select(APPOINTMENT_COLUMNS)
      .gte("starts_at", from.toISOString())
      .lt("starts_at", to.toISOString())
      .order("starts_at"),
    carregarOpcoesDePagamento(supabase),
  ]);
  const rows: AgendaRow[] = data ?? [];

  // Horários ocupados do Google entram aqui quando a integração estiver ligada.
  const busy: BusyBlock[] = [];

  const byDay = groupByDay(rows, tz);
  const dayRows = byDay.get(day) ?? [];
  const dayBusy = busy.filter((b) => instantToZoned(b.start, tz).date === day);
  const summary = isMonth
    ? weekSummary(rows.filter((r) => sameMonth(instantToZoned(r.starts_at, tz).date, day)))
    : weekSummary(rows);

  const q = (d: string) => `/agenda?ver=${view}&dia=${d}`;
  const prev = isMonth ? addMonths(day, -1) : addDays(day, -7);
  const next = isMonth ? addMonths(day, 1) : addDays(day, 7);
  const periodLabel = isMonth ? "Mês" : "Semana";

  return (
    <div className="space-y-6">
      <PageHeader title="Agenda" eyebrow={isMonth ? formatMonthLabel(day) : formatWeekLabel(day)}>
        <div className="flex items-center gap-2">
          <Link href={q(prev)} aria-label={isMonth ? "Mês anterior" : "Semana anterior"} className={navButton}>
            <ChevronLeft aria-hidden className="size-5" />
          </Link>
          {day !== today && (
            <Link
              href={q(today)}
              className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-brand"
            >
              Hoje
            </Link>
          )}
          <Link href={q(next)} aria-label={isMonth ? "Próximo mês" : "Próxima semana"} className={navButton}>
            <ChevronRight aria-hidden className="size-5" />
          </Link>
        </div>
      </PageHeader>

      <ToastFromQuery messages={AVISOS} />
      <KeyboardShortcuts
        keys={{
          n: `/agenda/nova?dia=${day}`,
          ArrowLeft: q(addDays(day, -1)),
          ArrowRight: q(addDays(day, 1)),
          ArrowUp: q(addDays(day, -7)),
          ArrowDown: q(addDays(day, 7)),
          PageUp: q(prev),
          PageDown: q(next),
          h: q(today),
          m: `/agenda?ver=mes&dia=${day}`,
          s: `/agenda?ver=semana&dia=${day}`,
        }}
      />

      <ViewSwitch view={view} day={day} />

      {isMonth ? (
        <MonthCalendar day={day} today={today} byDay={byDay} timeZone={tz} />
      ) : (
        <nav aria-label="Dias da semana" className="grid grid-cols-7 gap-1.5 sm:gap-3">
          {days.map((d) => {
            const count = activeCount(byDay.get(d));
            const selected = d === day;
            const weekend = isWeekend(d);
            return (
              <Link
                key={d}
                href={q(d)}
                replace
                scroll={false}
                aria-current={selected ? "date" : undefined}
                aria-label={`${formatDayLabel(d)}${weekend ? ", fim de semana" : ""}, ${atendimentosLabel(count)}`}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center rounded-xl text-xs transition-all",
                  selected
                    ? "bg-brand text-on-brand shadow-brand"
                    : weekend
                      ? "border border-hairline bg-weekend text-ink hover:bg-brand-soft"
                      : "border border-hairline bg-surface text-ink shadow-raised-sm hover:bg-surface-raised",
                  d === today && !selected && "ring-2 ring-brand/40",
                )}
              >
                <span className={cn("font-medium", selected ? "text-on-brand/85" : "text-ink-muted")}>
                  {weekdayShort(d)}
                </span>
                <span className="text-lg leading-tight font-bold tabular-nums">{Number(d.slice(8))}</span>
                {/* Até 3 atendimentos, um pontinho cada (lê-se de relance); acima disso, o número. */}
                <span
                  aria-hidden
                  className={cn(
                    "flex h-3 items-center gap-0.5 text-[10px] leading-3 font-bold",
                    selected ? "text-on-brand" : "text-brand",
                  )}
                >
                  {count > 3
                    ? count
                    : Array.from({ length: count }, (_, i) => (
                        <span
                          key={i}
                          className={cn("size-1 rounded-full", selected ? "bg-on-brand/85" : "bg-brand/70")}
                        />
                      ))}
                </span>
              </Link>
            );
          })}
        </nav>
      )}

      <section aria-labelledby="dia-titulo" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="dia-titulo" className="text-lg font-bold first-letter:uppercase">
            {dayHeading(day, today)}
          </h2>
          <Link
            href={`/agenda/nova?dia=${day}`}
            className="hidden min-h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-on-brand shadow-brand hover:bg-brand-strong lg:inline-flex"
          >
            <Plus aria-hidden className="size-4" /> Novo atendimento
          </Link>
        </div>
        <DayList rows={dayRows} busy={dayBusy} timeZone={tz} day={day} pagamento={pagamento} />
      </section>

      <p className="text-sm text-ink-muted">
        {periodLabel}: {atendimentosLabel(summary.count)} ·{" "}
        <span className="whitespace-nowrap">{formatBRL(cents(summary.net))} líquido previsto</span> ·{" "}
        <span className="whitespace-nowrap">{formatBRL(cents(summary.received))} recebido</span>
      </p>

      <ShortcutHint
        items={[
          ["N", "novo atendimento"],
          ["← →", "dia"],
          ["↑ ↓", "semana"],
          ["PgUp PgDn", isMonth ? "mês" : "semana"],
          ["M / S", "mês / semana"],
          ["H", "hoje"],
        ]}
      />
    </div>
  );
}

function dayHeading(day: string, today: string) {
  if (day === today) return `Hoje, ${formatDayLabel(day).split(", ")[1]}`;
  if (day === addDays(today, 1)) return `Amanhã, ${formatDayLabel(day).split(", ")[1]}`;
  return formatDayLabel(day);
}
