"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { cn } from "@/ui/cn";

import { atendimentosLabel } from "./calendario";
import {
  addMonths,
  formatDayLabel,
  formatMonthLabel,
  isLocalDate,
  isWeekend,
  monthGrid,
  sameMonth,
  startOfMonth,
  type LocalDate,
} from "./time";

const WEEKDAYS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

/**
 * Calendário da marcação: escolher o dia vendo o mês, quantos atendimentos
 * cada dia já tem e, com "Repetir" ou pacote, todas as datas que serão
 * marcadas. Sábado e domingo ficam em cinza. O campo de data continua ao lado
 * para quem prefere digitar.
 */
export function DatePickerCalendar({
  value,
  onChange,
  today,
  dayCounts = {},
  planned = [],
}: {
  value: string;
  onChange: (date: LocalDate) => void;
  today: LocalDate;
  dayCounts?: Record<string, number>;
  /** Datas que esta marcação vai criar (além do primeiro dia). */
  planned?: readonly LocalDate[];
}) {
  const selected = isLocalDate(value) ? value : null;
  const [month, setMonth] = useState<LocalDate>(startOfMonth(selected ?? today));
  // Ao digitar uma data de outro mês no campo, o calendário acompanha.
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    if (selected && !sameMonth(selected, month)) setMonth(startOfMonth(selected));
  }

  const plannedSet = new Set(planned);
  const navButton =
    "inline-flex size-11 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-brand-soft hover:text-brand";

  return (
    <div className="rounded-2xl border border-hairline bg-surface-raised p-2 sm:p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMonth(addMonths(month, -1))}
          aria-label="Mês anterior"
          className={navButton}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <p aria-live="polite" className="text-sm font-bold text-ink first-letter:uppercase">
          {formatMonthLabel(month)}
        </p>
        <button
          type="button"
          onClick={() => setMonth(addMonths(month, 1))}
          aria-label="Próximo mês"
          className={navButton}
        >
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </div>
      <div aria-hidden className="mb-1 grid grid-cols-7 gap-1">
        {WEEKDAYS.map((w, i) => (
          <span
            key={w}
            className={cn("rounded-md py-1 text-center text-xs font-semibold text-ink-muted", i >= 5 && "bg-weekend")}
          >
            {w}
          </span>
        ))}
      </div>
      <div role="group" aria-label="Escolher o dia" className="grid grid-cols-7 gap-1">
        {monthGrid(month)
          .flat()
          .map((d) => {
            const inMonth = sameMonth(d, month);
            const isSelected = d === selected;
            const isPlanned = !isSelected && plannedSet.has(d);
            const count = dayCounts[d] ?? 0;
            const weekend = isWeekend(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => onChange(d)}
                aria-pressed={isSelected}
                aria-label={`${formatDayLabel(d)}${d === today ? " (hoje)" : ""}${
                  weekend ? ", fim de semana" : ""
                }, ${atendimentosLabel(count)}${isPlanned ? ", entra nesta marcação" : ""}`}
                className={cn(
                  "relative flex min-h-11 flex-col items-center justify-center rounded-xl text-sm font-semibold tabular-nums transition-colors",
                  isSelected
                    ? "bg-brand text-on-brand shadow-brand"
                    : isPlanned
                      ? "bg-brand-soft text-brand-strong ring-1 ring-brand/40 ring-inset"
                      : weekend
                        ? cn("bg-weekend hover:bg-brand-soft", inMonth ? "text-ink" : "text-ink-muted")
                        : cn("hover:bg-brand-soft", inMonth ? "text-ink" : "text-ink-muted"),
                  d === today && !isSelected && "ring-2 ring-brand/50 ring-inset",
                )}
              >
                {Number(d.slice(8))}
                <span aria-hidden className={cn("flex h-1.5 items-center gap-0.5", count === 0 && "invisible")}>
                  {Array.from({ length: Math.min(count, 3) }, (_, i) => (
                    <span
                      key={i}
                      className={cn("size-1 rounded-full", isSelected ? "bg-on-brand/85" : "bg-brand/70")}
                    />
                  ))}
                </span>
              </button>
            );
          })}
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="flex gap-0.5">
            <span className="size-1 rounded-full bg-brand/70" />
          </span>
          já marcado
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded bg-weekend ring-1 ring-line ring-inset" />
          fim de semana
        </span>
        {planned.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded bg-brand-soft ring-1 ring-brand/40 ring-inset" />
            próximas datas
          </span>
        )}
      </p>
    </div>
  );
}
