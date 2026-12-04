import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, formatBRL } from "@/lib/format/money";
import { DayList, type AgendaRow, type BusyBlock } from "@/modules/agenda/day-list";
import { APPOINTMENT_COLUMNS } from "@/modules/agenda/queries";
import { KeyboardShortcuts, ShortcutHint } from "@/modules/agenda/shortcuts";
import { weekSummary } from "@/modules/agenda/status";
import {
  addDays,
  formatDayLabel,
  formatWeekLabel,
  instantToZoned,
  isLocalDate,
  todayIn,
  weekDays,
  weekRange,
  weekdayShort,
} from "@/modules/agenda/time";
import { cn } from "@/ui/cn";
import { PageHeader } from "@/ui/page-header";
import { ToastFromQuery } from "@/ui/toast";

export const metadata: Metadata = { title: "Agenda" };

const AVISOS = {
  marcada: "Consulta marcada.",
  serie: "Consultas recorrentes marcadas.",
  "serie-cancelada": "Consultas da série canceladas.",
  apagada: "Consulta apagada.",
};

const navButton =
  "flex size-11 items-center justify-center rounded-xl bg-surface text-ink shadow-raised-sm active:shadow-inset";

export default async function AgendaPage({ searchParams }: PageProps<"/agenda">) {
  const params = await searchParams;
  const ctx = await requireWorkspace();
  const { supabase, workspace } = ctx;
  const tz = workspace.timezone;

  const today = todayIn(tz);
  const day = typeof params.dia === "string" && isLocalDate(params.dia) ? params.dia : today;
  const days = weekDays(day);
  const { from, to } = weekRange(day, tz);

  const { data } = await supabase
    .from("appointments")
    .select(APPOINTMENT_COLUMNS)
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString())
    .order("starts_at");
  const rows: AgendaRow[] = data ?? [];

  // Horários ocupados do Google entram aqui quando a integração estiver ligada.
  const busy: BusyBlock[] = [];

  const byDay = new Map<string, AgendaRow[]>();
  for (const r of rows) {
    const d = instantToZoned(r.starts_at, tz).date;
    byDay.set(d, [...(byDay.get(d) ?? []), r]);
  }
  const dayRows = byDay.get(day) ?? [];
  const dayBusy = busy.filter((b) => instantToZoned(b.start, tz).date === day);
  const summary = weekSummary(rows);

  return (
    <div className="space-y-6">
      <PageHeader title="Agenda" eyebrow={formatWeekLabel(day)}>
        <div className="flex items-center gap-2">
          <Link href={`/agenda?dia=${addDays(day, -7)}`} aria-label="Semana anterior" className={navButton}>
            <ChevronLeft aria-hidden className="size-5" />
          </Link>
          {day !== today && (
            <Link
              href="/agenda"
              className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-brand"
            >
              Hoje
            </Link>
          )}
          <Link href={`/agenda?dia=${addDays(day, 7)}`} aria-label="Próxima semana" className={navButton}>
            <ChevronRight aria-hidden className="size-5" />
          </Link>
        </div>
      </PageHeader>

      <ToastFromQuery messages={AVISOS} />
      <KeyboardShortcuts
        keys={{
          n: `/agenda/nova?dia=${day}`,
          ArrowLeft: `/agenda?dia=${addDays(day, -1)}`,
          ArrowRight: `/agenda?dia=${addDays(day, 1)}`,
          ArrowUp: `/agenda?dia=${addDays(day, -7)}`,
          ArrowDown: `/agenda?dia=${addDays(day, 7)}`,
          h: "/agenda",
        }}
      />

      <nav aria-label="Dias da semana" className="grid grid-cols-7 gap-1.5 sm:gap-3">
        {days.map((d) => {
          const count = (byDay.get(d) ?? []).filter((r) => r.status !== "cancelled").length;
          const selected = d === day;
          return (
            <Link
              key={d}
              href={`/agenda?dia=${d}`}
              aria-current={selected ? "date" : undefined}
              aria-label={`${formatDayLabel(d)}, ${count} ${count === 1 ? "consulta" : "consultas"}`}
              className={cn(
                "flex min-h-16 flex-col items-center justify-center rounded-xl text-xs transition-all",
                selected ? "bg-brand text-on-brand shadow-inset" : "bg-surface text-ink shadow-raised-sm",
                d === today && !selected && "ring-2 ring-brand/40",
              )}
            >
              <span className={cn("font-medium", selected ? "text-on-brand/85" : "text-ink-muted")}>
                {weekdayShort(d)}
              </span>
              <span className="text-lg leading-tight font-bold tabular-nums">{Number(d.slice(8))}</span>
              <span aria-hidden className="h-3 text-[10px] leading-3 font-semibold">
                {count > 0 ? count : ""}
              </span>
            </Link>
          );
        })}
      </nav>

      <section aria-labelledby="dia-titulo" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="dia-titulo" className="text-lg font-bold first-letter:uppercase">
            {dayHeading(day, today)}
          </h2>
          <Link
            href={`/agenda/nova?dia=${day}`}
            className="hidden min-h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-on-brand shadow-raised-sm hover:bg-brand-strong sm:inline-flex"
          >
            <Plus aria-hidden className="size-4" /> Nova consulta
          </Link>
        </div>
        <DayList rows={dayRows} busy={dayBusy} timeZone={tz} day={day} />
      </section>

      <p className="text-sm text-ink-muted">
        Semana: {summary.count} {summary.count === 1 ? "consulta" : "consultas"} ·{" "}
        <span className="whitespace-nowrap">{formatBRL(cents(summary.net))} líquido previsto</span> ·{" "}
        <span className="whitespace-nowrap">{formatBRL(cents(summary.received))} recebido</span>
      </p>

      <ShortcutHint
        items={[
          ["N", "nova consulta"],
          ["← →", "dia"],
          ["↑ ↓", "semana"],
          ["H", "hoje"],
        ]}
      />

      {/* Botão de ação rápida no celular, acima da barra inferior. */}
      <Link
        href={`/agenda/nova?dia=${day}`}
        aria-label="Nova consulta"
        className="fixed right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex size-14 items-center justify-center rounded-full bg-brand text-on-brand shadow-raised hover:bg-brand-strong sm:hidden"
      >
        <Plus aria-hidden className="size-6" />
      </Link>
    </div>
  );
}

function dayHeading(day: string, today: string) {
  if (day === today) return `Hoje, ${formatDayLabel(day).split(", ")[1]}`;
  if (day === addDays(today, 1)) return `Amanhã, ${formatDayLabel(day).split(", ")[1]}`;
  return formatDayLabel(day);
}
