"use client";

import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { useEffect, useRef } from "react";

import { cn } from "@/ui/cn";

import {
  buildDayTimeline,
  formatDuration,
  minutesToTime,
  type DayItem,
  type DaySchedule,
  type TimelineEntry,
} from "./horarios-do-dia";
import type { BookingSpace } from "./recorrencia";
import { formatDayLabel, type LocalTime } from "./time";

/**
 * Horários do dia escolhido, dentro da marcação: o que já está marcado
 * (paciente e consultório, sublocações) e os horários livres em blocos de
 * meia hora. Tocar num livre preenche o horário; o campo de hora continua
 * aceitando digitação. O horário escolhido aparece destacado e, se bater
 * com outro atendimento, avisa antes de salvar (o servidor confere de novo).
 */
export function DaySlots({
  schedule,
  loading,
  failed,
  time,
  durationMinutes,
  space,
  ignoreId,
  repeating,
  onPick,
}: {
  schedule: DaySchedule | undefined;
  loading: boolean;
  failed: boolean;
  time: string;
  durationMinutes: number;
  space: BookingSpace;
  ignoreId?: string;
  /** Com repetição, só o primeiro dia aparece aqui; os outros são conferidos ao marcar. */
  repeating: boolean;
  onPick: (time: LocalTime) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const date = schedule?.date;

  const timeline = schedule
    ? buildDayTimeline(schedule.items, {
        durationMinutes,
        space,
        selectedTime: time,
        ignoreId,
        nowMinutes: schedule.nowMinutes,
      })
    : null;

  // Ao abrir ou trocar de dia, rola até o horário escolhido (ou o primeiro
  // marcado), deixando um pouco do que vem antes à vista.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const target =
      list.querySelector<HTMLElement>("[data-escolhido]") ??
      list.querySelector<HTMLElement>("[data-marcado]") ??
      list.querySelector<HTMLElement>("li");
    list.scrollTop = target ? Math.max(0, target.offsetTop - Math.round(list.clientHeight / 3)) : 0;
  }, [date]);

  const selection = timeline?.selection ?? null;

  return (
    <section
      aria-label="Horários do dia"
      className="flex min-w-0 flex-col rounded-2xl border border-hairline bg-surface-raised p-2 sm:p-3"
    >
      <div className="flex items-baseline justify-between gap-2 px-1 pt-1">
        <h3 className="text-sm font-bold text-ink first-letter:uppercase">
          {date ? `Horários de ${formatDayLabel(date)}` : "Horários do dia"}
        </h3>
        <span className="shrink-0 text-xs text-ink-muted">
          {formatDuration(durationMinutes)}
          {space.kind === "room_rental" ? " · sala" : ""}
        </span>
      </div>

      <p aria-live="polite" className="min-h-6 px-1 pt-1 pb-2 text-sm">
        {loading ? (
          <span className="text-ink-muted">Carregando horários…</span>
        ) : failed ? (
          <span className="text-danger">Não deu para carregar os horários. O aviso de choque continua ao salvar.</span>
        ) : selection && selection.clashes.length ? (
          <span className="inline-flex items-start gap-1.5 font-semibold text-danger">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {minutesToTime(selection.start)}–{minutesToTime(selection.end)} bate com{" "}
            {describeClashes(selection.clashes)}.
          </span>
        ) : selection ? (
          <span className="inline-flex items-start gap-1.5 font-semibold text-positive">
            <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
            {minutesToTime(selection.start)}–{minutesToTime(selection.end)} está livre.
          </span>
        ) : (
          <span className="text-ink-muted">Toque num horário livre para preencher.</span>
        )}
      </p>

      {timeline && (
        <ol
          ref={listRef}
          aria-busy={loading}
          className={cn(
            "relative max-h-80 space-y-1 overflow-y-auto overscroll-contain rounded-xl pr-1 lg:max-h-96",
            loading && "opacity-60",
          )}
        >
          {timeline.entries.map((entry) => (
            <Entry key={entryKey(entry)} entry={entry} space={space} onPick={onPick} />
          ))}
        </ol>
      )}

      <p className="px-1 pt-2 text-xs text-ink-muted">
        {repeating
          ? "Nas repetições, as outras datas são conferidas ao marcar."
          : space.kind === "room_rental"
            ? "Sublocação só bate com outro uso da mesma sala."
            : "Sublocação em outra sala não ocupa o seu horário."}
      </p>
    </section>
  );
}

function entryKey(entry: TimelineEntry): string {
  return entry.type === "busy" ? `b-${entry.item.id}` : `${entry.type}-${entry.at}`;
}

function describeClashes(clashes: DayItem[]): string {
  const first = clashes[0]!;
  const more = clashes.length > 1 ? ` e mais ${clashes.length - 1}` : "";
  return `${first.kind === "room_rental" ? `sublocação (${first.label})` : first.label}, ${minutesToTime(first.start)}–${minutesToTime(first.end)}${more}`;
}

function Entry({
  entry,
  space,
  onPick,
}: {
  entry: TimelineEntry;
  space: BookingSpace;
  onPick: (time: LocalTime) => void;
}) {
  const timeCol = "w-12 shrink-0 font-bold tabular-nums";

  if (entry.type === "busy") {
    const { item } = entry;
    const range = `${minutesToTime(item.start)}–${minutesToTime(item.end)}`;
    const who = item.kind === "room_rental" ? `Sublocação: ${item.label}` : item.label;
    const note = entry.competes ? null : space.kind === "room_rental" ? "outra sala" : "não ocupa você";
    return (
      <li
        data-marcado=""
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm",
          entry.competes ? "border-l-4 border-brand bg-surface-sunken text-ink" : "bg-surface-sunken/60 text-ink-muted",
        )}
      >
        <span className={timeCol}>{minutesToTime(item.start)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{who}</span>
          <span className="block truncate text-xs text-ink-muted">
            {range}
            {item.office ? ` · ${item.office}` : ""}
            {note ? ` · ${note}` : ""}
          </span>
        </span>
      </li>
    );
  }

  if (entry.type === "selection") {
    const clash = entry.clashes.length > 0;
    return (
      <li
        data-escolhido=""
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold",
          clash ? "bg-danger-soft text-danger ring-1 ring-danger/50 ring-inset" : "bg-brand text-on-brand",
        )}
      >
        <span className={timeCol}>{minutesToTime(entry.at)}</span>
        <span className="min-w-0 flex-1">
          {clash ? "Este horário bate" : "Novo atendimento"} · {minutesToTime(entry.at)}–{minutesToTime(entry.end)}
        </span>
      </li>
    );
  }

  const time = minutesToTime(entry.at);
  return (
    <li {...(entry.selected ? { "data-escolhido": "" } : {})}>
      <button
        type="button"
        onClick={() => onPick(time)}
        aria-pressed={entry.selected}
        aria-label={
          entry.selected
            ? `${time}, horário escolhido`
            : entry.fits
              ? `Marcar às ${time}, livre`
              : `Marcar às ${time}, só ${formatDuration(entry.freeMinutes)} livres`
        }
        className={cn(
          "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors",
          entry.selected
            ? "bg-brand font-semibold text-on-brand"
            : "text-ink hover:bg-brand-soft hover:text-brand-strong focus-visible:bg-brand-soft",
        )}
      >
        <span className={timeCol}>{time}</span>
        <span className={cn("flex-1", !entry.selected && "text-ink-muted")}>
          {entry.selected ? (
            "Novo atendimento"
          ) : entry.fits ? (
            "Livre"
          ) : (
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden className="size-3.5" />
              Só {formatDuration(entry.freeMinutes)} livres
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
