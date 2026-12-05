import Link from "next/link";

import { cn } from "@/ui/cn";

import { activeCount, atendimentosLabel, dayLoad, occupiesAgenda } from "./calendario";
import type { AgendaRow } from "./day-list";
import { formatDayLabel, instantToZoned, isWeekend, monthGrid, sameMonth, type LocalDate } from "./time";

const WEEKDAYS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

/** Fundo do dia conforme a carga (acentos decorativos; o texto continua em tinta). */
const loadTone = ["bg-surface-sunken/70", "bg-surface-sunken/70", "bg-peach/45", "bg-blush/70"] as const;

/**
 * Calendário do mês: segunda a domingo (sábado e domingo em cinza), com a
 * quantidade de atendimentos de cada dia e um tom mais forte nos dias mais cheios. Tocar num dia mostra a lista
 * dele logo abaixo. Em telas largas, cada dia mostra os primeiros atendimentos.
 */
export function MonthCalendar({
  day,
  today,
  byDay,
  timeZone,
}: {
  day: LocalDate;
  today: LocalDate;
  byDay: Map<LocalDate, AgendaRow[]>;
  timeZone: string;
}) {
  const weeks = monthGrid(day);
  const busiest = Math.max(
    0,
    ...weeks
      .flat()
      .filter((d) => sameMonth(d, day))
      .map((d) => activeCount(byDay.get(d))),
  );

  return (
    <div className="rounded-3xl border border-hairline bg-surface p-2 shadow-raised sm:p-3">
      <div aria-hidden className="mb-1 grid grid-cols-7 gap-1 sm:gap-2">
        {WEEKDAYS.map((w, i) => (
          <span
            key={w}
            className={cn("rounded-md py-1 text-center text-xs font-semibold text-ink-muted", i >= 5 && "bg-weekend")}
          >
            {w}
          </span>
        ))}
      </div>
      <nav aria-label="Dias do mês" className="grid grid-cols-7 gap-1 sm:gap-2">
        {weeks.flat().map((d) => {
          const rows = (byDay.get(d) ?? []).filter(occupiesAgenda);
          const count = rows.length;
          const inMonth = sameMonth(d, day);
          const selected = d === day;
          const isToday = d === today;
          const weekend = isWeekend(d);
          return (
            <Link
              key={d}
              href={`/agenda?ver=mes&dia=${d}`}
              replace
              scroll={false}
              aria-current={selected ? "date" : undefined}
              aria-label={`${formatDayLabel(d)}${isToday ? " (hoje)" : ""}${weekend ? ", fim de semana" : ""}, ${atendimentosLabel(count)}`}
              className={cn(
                "flex min-h-14 flex-col items-center gap-0.5 rounded-xl p-1 transition-all sm:min-h-24 sm:items-stretch sm:p-2",
                selected
                  ? "bg-brand text-on-brand shadow-brand"
                  : inMonth
                    ? // Fim de semana em cinza; dia cheio continua com o tom de carga.
                      `${weekend && dayLoad(count, busiest) < 2 ? "bg-weekend" : loadTone[dayLoad(count, busiest)]} hover:bg-brand-soft`
                    : weekend
                      ? "bg-weekend/60 text-ink-muted"
                      : "bg-transparent text-ink-muted",
                isToday && !selected && "ring-2 ring-brand/50",
              )}
            >
              <span className="flex items-center justify-between gap-1">
                <span className="text-sm leading-6 font-bold tabular-nums">{Number(d.slice(8))}</span>
                {count > 0 && (
                  <span
                    aria-hidden
                    className={cn(
                      "hidden min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5 font-bold tabular-nums sm:inline",
                      selected ? "bg-on-brand/20 text-on-brand" : "bg-brand-soft text-brand-strong",
                    )}
                  >
                    {count}
                  </span>
                )}
              </span>
              {/* Celular: só o número de atendimentos. */}
              <span
                aria-hidden
                className={cn(
                  "min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5 font-bold tabular-nums sm:hidden",
                  count === 0 ? "invisible" : selected ? "bg-on-brand/20 text-on-brand" : "bg-brand text-on-brand",
                )}
              >
                {count || 0}
              </span>
              {/* Telas largas: os primeiros atendimentos do dia. */}
              <span aria-hidden className="hidden space-y-0.5 sm:block">
                {rows.slice(0, 3).map((r) => (
                  <span
                    key={r.id}
                    className={cn("block truncate text-[11px] leading-4", selected ? "text-on-brand" : "text-ink")}
                  >
                    <span className="font-semibold tabular-nums">{instantToZoned(r.starts_at, timeZone).time}</span>{" "}
                    {r.patient?.full_name.split(" ")[0] ?? r.title}
                  </span>
                ))}
                {count > 3 && (
                  <span className={cn("block text-[11px] font-semibold", selected ? "text-on-brand" : "text-brand")}>
                    +{count - 3}
                  </span>
                )}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
