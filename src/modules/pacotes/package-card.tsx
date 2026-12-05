import { CircleDollarSign } from "lucide-react";

import { cents, centsToInput, formatBRL } from "@/lib/format/money";
import { formatDayLabel, instantToZoned } from "@/modules/agenda/time";
import { PagarComConta } from "@/modules/contas/pagar-com-conta";
import { contaSugerida, type OpcoesDePagamento } from "@/modules/contas/sugestao";
import { describeUsage, type PackageUsage } from "@/modules/servicos/cobranca";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { Disclosure } from "@/ui/disclosure";
import { ActionForm, FormField, FormTextArea, SubmitButton } from "@/ui/form/action-form";

import { cancelPackage, deletePackage, setPackagePaid, updatePackage } from "./actions";

export type PackageRow = {
  id: string;
  name: string;
  kind: "session" | "room_rental";
  title: string | null;
  sessions_total: number;
  price_cents: number;
  net_cents: number | null;
  sold_at: string;
  paid_at: string | null;
  cancelled_at: string | null;
  expected_payment_on: string | null;
  notes: string | null;
  channel_id: string | null;
  account_id: string | null;
  patient: { full_name: string } | null;
  usage: PackageUsage;
};

/** Cartão do pacote: quem, uso dos encontros, pagamento e edição. */
export function PackageCard({ p, tz, pagamento }: { p: PackageRow; tz: string; pagamento?: OpcoesDePagamento }) {
  const who = p.patient?.full_name ?? p.title ?? "Sem nome";
  const soldOn = instantToZoned(p.sold_at, tz).date;
  const pct = Math.min(100, Math.round((p.usage.used / Math.max(1, p.usage.total)) * 100));
  return (
    <Card className={cn("space-y-3", p.cancelled_at && "opacity-75")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{who}</p>
          <p className="text-xs text-ink-muted">
            {p.name}
            {p.kind === "room_rental" ? " · sublocação" : ""} · vendido em {formatDayLabel(soldOn)}
            {p.cancelled_at ? " · cancelado" : ""}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold tabular-nums">{formatBRL(cents(p.price_cents))}</p>
          {p.net_cents !== null && p.net_cents !== p.price_cents && (
            <p className="text-xs text-ink-muted tabular-nums">líquido {formatBRL(cents(p.net_cents))}</p>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <div
          role="progressbar"
          aria-label="Encontros usados"
          aria-valuemin={0}
          aria-valuemax={p.usage.total}
          aria-valuenow={p.usage.used}
          className="h-2 overflow-hidden rounded-full bg-line/60"
        >
          {/* Largura em classes (a CSP bloqueia style inline). */}
          <div className={cn("h-full rounded-full bg-brand", widthClass(pct))} />
        </div>
        <p className="text-xs text-ink-muted">
          {describeUsage(p.usage)}
          {p.usage.happened > 0
            ? ` · ${p.usage.happened} já ${p.usage.happened === 1 ? "aconteceu" : "aconteceram"}`
            : ""}
          {p.usage.remaining > 0 && !p.cancelled_at
            ? ` · ${p.usage.remaining === 1 ? "falta 1" : `faltam ${p.usage.remaining}`}`
            : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!p.paid_at && pagamento && pagamento.contas.length > 0 ? (
          <PagarComConta
            action={setPackagePaid}
            campos={{ id: p.id }}
            contas={pagamento.contas}
            sugerida={contaSugerida(pagamento, { channelId: p.channel_id, accountId: p.account_id })}
            descricao={`${who} · ${formatBRL(cents(p.net_cents ?? p.price_cents))}`}
            rotulo="Marcar como pago"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 text-sm font-semibold text-ink ring-1 ring-hairline transition-colors ring-inset"
          />
        ) : (
          <form action={setPackagePaid}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="paid" value={p.paid_at ? "false" : "true"} />
            <button
              type="submit"
              aria-pressed={Boolean(p.paid_at)}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-all",
                p.paid_at
                  ? "bg-brand text-on-brand shadow-inset"
                  : "bg-surface text-ink ring-1 ring-hairline ring-inset",
              )}
            >
              <CircleDollarSign aria-hidden className="size-4" />
              {p.paid_at ? "Pago" : "Marcar como pago"}
            </button>
          </form>
        )}
        <span className="text-xs text-ink-muted">
          {p.paid_at
            ? `Recebido em ${formatDayLabel(instantToZoned(p.paid_at, tz).date)}`
            : p.expected_payment_on && !p.cancelled_at
              ? `Previsto para ${formatDayLabel(p.expected_payment_on)}`
              : ""}
        </span>
      </div>

      <Disclosure summary={<span className="text-sm font-semibold text-brand">Editar pacote</span>}>
        <div className="space-y-4">
          <ActionForm action={updatePackage} className="space-y-4">
            <input type="hidden" name="id" value={p.id} />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                id={`pacote-${p.id}-valor`}
                label="Valor (R$)"
                name="price"
                inputMode="decimal"
                required
                defaultValue={centsToInput(p.price_cents)}
              />
              <FormField
                id={`pacote-${p.id}-encontros`}
                label="Encontros"
                name="sessionsTotal"
                inputMode="numeric"
                required
                defaultValue={p.sessions_total}
              />
            </div>
            <FormField
              id={`pacote-${p.id}-data`}
              label="Data da venda"
              name="soldOn"
              type="date"
              required
              defaultValue={soldOn}
            />
            <FormTextArea
              id={`pacote-${p.id}-obs`}
              label="Observação (opcional)"
              name="notes"
              rows={2}
              maxLength={500}
              defaultValue={p.notes ?? ""}
            />
            <SubmitButton className="w-full sm:w-auto">Salvar pacote</SubmitButton>
          </ActionForm>
          {p.usage.used === 0 ? (
            <ActionForm action={deletePackage}>
              <input type="hidden" name="id" value={p.id} />
              <SubmitButton variant="ghost" pendingText="Apagando…" className="text-danger">
                Apagar pacote (nenhum encontro usado)
              </SubmitButton>
            </ActionForm>
          ) : (
            !p.cancelled_at && (
              <ActionForm action={cancelPackage}>
                <input type="hidden" name="id" value={p.id} />
                <SubmitButton variant="ghost" pendingText="Cancelando…" className="text-danger">
                  Cancelar pacote e os atendimentos agendados dele
                </SubmitButton>
              </ActionForm>
            )
          )}
        </div>
      </Disclosure>
    </Card>
  );
}

/** Classes fixas de largura (Tailwind precisa vê-las escritas). */
const WIDTHS = [
  "w-0",
  "w-1/12",
  "w-2/12",
  "w-3/12",
  "w-4/12",
  "w-5/12",
  "w-6/12",
  "w-7/12",
  "w-8/12",
  "w-9/12",
  "w-10/12",
  "w-11/12",
  "w-full",
] as const;
function widthClass(pct: number): string {
  return WIDTHS[Math.round((pct / 100) * 12)] ?? "w-0";
}
