import { Building2, CircleDollarSign, MonitorSmartphone, Pencil, Repeat } from "lucide-react";
import Link from "next/link";

import { cents, formatBRL } from "@/lib/format/money";
import type { OpcoesDePagamento } from "@/modules/contas/sugestao";
import { cn } from "@/ui/cn";
import { EmptyState } from "@/ui/empty-state";

import { STATUS_LABEL, type AppointmentModality, type AppointmentStatus } from "./status";
import { RepeatButton } from "./repeat-button";
import { StatusButtons } from "./status-buttons";
import { instantToZoned } from "./time";

export type AgendaRow = {
  id: string;
  series_id: string | null;
  kind: "session" | "room_rental";
  package_id: string | null;
  title: string | null;
  modality: AppointmentModality;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  price_cents: number;
  net_cents: number | null;
  paid_at: string | null;
  channel_id: string | null;
  account_id: string | null;
  patient: { full_name: string } | null;
  service: { name: string } | null;
  office: { name: string } | null;
  channel: { name: string } | null;
  package: { name: string; sessions_total: number } | null;
};

/** Horário ocupado vindo de outra agenda (Google), sem detalhes do evento. */
export type BusyBlock = { start: Date; end: Date };

type Item = { kind: "appointment"; at: string; row: AgendaRow } | { kind: "busy"; at: string; block: BusyBlock };

const statusTone: Record<AppointmentStatus, string> = {
  scheduled: "bg-brand-soft text-brand-strong",
  done: "bg-positive/12 text-positive",
  no_show: "bg-danger-soft text-danger",
  cancelled: "bg-line/60 text-ink-muted",
};

export function DayList({
  rows,
  busy = [],
  timeZone,
  day,
  emptyText = "Nenhum atendimento neste dia.",
  pagamento,
}: {
  rows: AgendaRow[];
  busy?: BusyBlock[];
  timeZone: string;
  day: string;
  emptyText?: string;
  /** Contas para escolher ao marcar como pago (sem contas, "Pago" é um toque só). */
  pagamento?: OpcoesDePagamento;
}) {
  const items: Item[] = [
    ...rows.map((row) => ({ kind: "appointment" as const, at: row.starts_at, row })),
    ...busy.map((block) => ({ kind: "busy" as const, at: block.start.toISOString(), block })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  if (!items.length) {
    return <EmptyState>{emptyText}</EmptyState>;
  }

  const time = (iso: string | Date) => instantToZoned(iso, timeZone).time;

  return (
    <ol className="space-y-3">
      {items.map((item) =>
        item.kind === "busy" ? (
          <li
            key={`busy-${item.at}`}
            className="flex min-h-11 items-center gap-3 rounded-card bg-line/40 px-5 py-2 text-sm text-ink-muted"
          >
            <span className="font-semibold tabular-nums">
              {time(item.block.start)}–{time(item.block.end)}
            </span>
            Ocupado (Google)
          </li>
        ) : (
          <li
            key={item.row.id}
            className={cn(
              "rounded-card border border-hairline bg-surface p-4 shadow-raised sm:p-5",
              item.row.status === "cancelled" && "opacity-70",
            )}
          >
            <div className="flex items-start gap-3">
              <div className="w-14 shrink-0 pt-0.5 text-sm font-bold tabular-nums">
                {time(item.row.starts_at)}
                <span className="block text-xs font-medium text-ink-muted">{time(item.row.ends_at)}</span>
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p
                  className={cn(
                    "truncate font-semibold",
                    item.row.status === "cancelled" && "line-through decoration-ink-muted",
                  )}
                >
                  {item.row.patient?.full_name ?? item.row.title ?? "Atendimento"}
                  {item.row.kind === "room_rental" ? (
                    <span className="ml-2 text-xs font-medium text-ink-muted">sublocação</span>
                  ) : (
                    !item.row.patient && <span className="ml-2 text-xs font-medium text-ink-muted">avulsa</span>
                  )}
                  {item.row.series_id && (
                    <Repeat aria-label="Recorrente" className="ml-2 inline size-3.5 align-[-2px] text-ink-muted" />
                  )}
                </p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    {item.row.modality === "online" ? (
                      <MonitorSmartphone aria-hidden className="size-3.5" />
                    ) : (
                      <Building2 aria-hidden className="size-3.5" />
                    )}
                    {item.row.office?.name ?? (item.row.modality === "online" ? "Online" : "Presencial")}
                  </span>
                  {item.row.service && <span>{item.row.service.name}</span>}
                  {item.row.channel && <span>{item.row.channel.name}</span>}
                  {item.row.package_id ? (
                    <span className="font-semibold text-ink">Pacote</span>
                  ) : (
                    // R$ 0,00 em cinza neutro (ícone e texto), nunca verde: não há dinheiro a celebrar.
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 font-semibold",
                        item.row.price_cents === 0 ? "text-ink-muted" : "text-ink",
                      )}
                    >
                      {item.row.paid_at && (
                        <CircleDollarSign
                          aria-label="Pago"
                          className={cn("size-3.5", item.row.price_cents === 0 ? "text-ink-muted" : "text-positive")}
                        />
                      )}
                      {formatBRL(cents(item.row.price_cents))}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", statusTone[item.row.status])}>
                  {STATUS_LABEL[item.row.status]}
                </span>
                <Link
                  href={`/agenda/${item.row.id}?dia=${day}`}
                  aria-label="Editar atendimento"
                  className="-mr-2 flex size-11 items-center justify-center rounded-lg text-ink-muted hover:text-ink"
                >
                  <Pencil aria-hidden className="size-4" />
                </Link>
              </div>
            </div>
            {item.row.status !== "cancelled" && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-line/60 pt-3">
                <StatusButtons
                  id={item.row.id}
                  status={item.row.status}
                  paid={Boolean(item.row.paid_at)}
                  compact
                  payable={!item.row.package_id}
                  pagamento={
                    pagamento && {
                      opcoes: pagamento,
                      channelId: item.row.channel_id,
                      accountId: item.row.account_id,
                      descricao: [
                        item.row.patient?.full_name ?? item.row.title,
                        item.row.net_cents ? formatBRL(cents(item.row.net_cents)) : null,
                      ]
                        .filter(Boolean)
                        .join(" · "),
                    }
                  }
                />
                {/* Na série a próxima já existe; nas outras, repetir é um toque. */}
                {!item.row.series_id && <RepeatButton id={item.row.id} compact />}
              </div>
            )}
          </li>
        ),
      )}
    </ol>
  );
}
