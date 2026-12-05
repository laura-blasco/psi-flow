"use client";

import { Ban, Check, CircleDollarSign, RotateCcw, UserX } from "lucide-react";
import { useFormStatus } from "react-dom";

import { PagarComConta } from "@/modules/contas/pagar-com-conta";
import { contaSugerida, type OpcoesDePagamento } from "@/modules/contas/sugestao";
import { cn } from "@/ui/cn";

import { setAppointmentPaid, setAppointmentStatus } from "./actions";
import type { AppointmentStatus } from "./status";

const chip =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-all disabled:opacity-60";

function Chip({ active, label, children }: { active: boolean; label: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-pressed={active}
      aria-label={label}
      className={cn(
        chip,
        active
          ? "bg-brand-soft text-brand-strong ring-1 ring-brand/30 ring-inset"
          : "bg-surface-raised text-ink ring-1 ring-line ring-inset hover:text-brand hover:ring-brand/30",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Ações de um toque no atendimento. Tocar de novo no status ativo volta para
 * "agendado" (desfazer sem menu).
 */
export function StatusButtons({
  id,
  status,
  paid,
  compact = false,
  payable = true,
  pagamento,
}: {
  id: string;
  status: AppointmentStatus;
  paid: boolean;
  compact?: boolean;
  /** Atendimento de pacote não tem "Pago": o pagamento é do pacote. */
  payable?: boolean;
  /** Com contas cadastradas, "Pago" abre a escolha da conta ali mesmo. */
  pagamento?: {
    opcoes: OpcoesDePagamento;
    channelId: string | null;
    accountId: string | null;
    descricao?: string;
  };
}) {
  const statusForm = (target: AppointmentStatus, label: string, Icon: typeof Check) => {
    const active = status === target;
    return (
      <form action={setAppointmentStatus}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="status" value={active ? "scheduled" : target} />
        <Chip active={active} label={active ? `Desfazer: ${label}` : `Marcar como ${label.toLowerCase()}`}>
          {active ? <RotateCcw aria-hidden className="size-4" /> : <Icon aria-hidden className="size-4" />}
          {label}
        </Chip>
      </form>
    );
  };

  return (
    <div className="flex flex-wrap gap-2">
      {statusForm("done", "Realizado", Check)}
      {statusForm("no_show", "Falta", UserX)}
      {payable && !paid && pagamento && pagamento.opcoes.contas.length > 0 ? (
        <PagarComConta
          action={setAppointmentPaid}
          campos={{ id }}
          contas={pagamento.opcoes.contas}
          sugerida={contaSugerida(pagamento.opcoes, pagamento)}
          descricao={pagamento.descricao}
          className={cn(
            chip,
            "bg-surface-raised text-ink ring-1 ring-line ring-inset hover:text-brand hover:ring-brand/30",
          )}
        />
      ) : (
        payable && (
          <form action={setAppointmentPaid}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="paid" value={paid ? "false" : "true"} />
            <Chip active={paid} label={paid ? "Desfazer: pago" : "Marcar como pago"}>
              <CircleDollarSign aria-hidden className="size-4" />
              Pago
            </Chip>
          </form>
        )
      )}
      {!compact && statusForm("cancelled", "Cancelado", Ban)}
    </div>
  );
}
