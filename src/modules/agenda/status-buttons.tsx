"use client";

import { Ban, Check, CircleDollarSign, RotateCcw, UserX } from "lucide-react";
import { useFormStatus } from "react-dom";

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
      className={cn(chip, active ? "bg-brand text-on-brand shadow-inset" : "bg-surface text-ink shadow-raised-sm")}
    >
      {children}
    </button>
  );
}

/**
 * Ações de um toque na consulta. Tocar de novo no status ativo volta para
 * "agendada" (desfazer sem menu).
 */
export function StatusButtons({
  id,
  status,
  paid,
  compact = false,
  payable = true,
}: {
  id: string;
  status: AppointmentStatus;
  paid: boolean;
  compact?: boolean;
  /** Consulta de pacote não tem "Paga": o pagamento é do pacote. */
  payable?: boolean;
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
      {statusForm("done", "Realizada", Check)}
      {statusForm("no_show", "Falta", UserX)}
      {payable && (
        <form action={setAppointmentPaid}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="paid" value={paid ? "false" : "true"} />
          <Chip active={paid} label={paid ? "Desfazer: paga" : "Marcar como paga"}>
            <CircleDollarSign aria-hidden className="size-4" />
            Paga
          </Chip>
        </form>
      )}
      {!compact && statusForm("cancelled", "Cancelada", Ban)}
    </div>
  );
}
