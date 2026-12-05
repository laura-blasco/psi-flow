"use client";

import { useState } from "react";

import { Button } from "@/ui/button";
import { ActionForm, SubmitButton } from "@/ui/form/action-form";

import { cancelFollowing } from "./actions";

/** Cancela esta e as próximas da série, com uma confirmação antes. */
export function CancelSeries({ id, total }: { id: string; total: number }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button variant="ghost" className="w-full" onClick={() => setAsking(true)}>
        Cancelar esta e as próximas da série
      </Button>
    );
  }
  return (
    <ActionForm action={cancelFollowing} className="space-y-3 rounded-card bg-danger-soft p-4">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm font-medium text-danger">
        Cancelar {total === 1 ? "1 atendimento" : `${total} atendimentos`}? Realizadas e faltas ficam como estão.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="soft" onClick={() => setAsking(false)}>
          Voltar
        </Button>
        <SubmitButton pendingText="Cancelando…">Sim, cancelar</SubmitButton>
      </div>
    </ActionForm>
  );
}
