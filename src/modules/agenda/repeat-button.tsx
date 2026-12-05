"use client";

import { CalendarPlus } from "lucide-react";

import { ActionForm, SubmitButton } from "@/ui/form/action-form";

import { repeatAppointment } from "./actions";

/**
 * Um toque: a mesma consulta uma semana depois, no mesmo horário. O aviso
 * "Marcada para…" confirma sem sair do dia que está na tela.
 */
export function RepeatButton({ id, compact = false }: { id: string; compact?: boolean }) {
  return (
    <ActionForm action={repeatAppointment}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton
        // Na lista do dia é ação secundária: discreta, para não competir com o status.
        variant={compact ? "quiet" : "soft"}
        pendingText="Marcando…"
        aria-label="Repetir na próxima semana, mesmo horário"
        className="min-h-11 rounded-xl px-3"
      >
        <CalendarPlus aria-hidden className="size-4" />
        {compact ? "+1 semana" : "Repetir na próxima semana"}
      </SubmitButton>
    </ActionForm>
  );
}
