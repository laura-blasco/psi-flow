"use client";

import { ActionForm, FormSelect, SubmitButton } from "@/ui/form/action-form";

import { moverParaConta } from "./actions";
import type { OrigemDoMovimento } from "./saldos";

/** Troca a conta de um movimento (ou deixa sem conta). */
export function MoverForm({
  origem,
  id,
  contaAtual,
  contas,
}: {
  origem: OrigemDoMovimento;
  id: string;
  contaAtual: string | null;
  contas: readonly { id: string; name: string }[];
}) {
  return (
    <ActionForm action={moverParaConta} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="origem" value={origem} />
      <input type="hidden" name="id" value={id} />
      <FormSelect
        id={`mover-${id}`}
        label="Conta"
        name="accountId"
        className="min-w-0 flex-1 basis-48"
        defaultValue={contaAtual ?? ""}
        options={[
          { value: "", label: "Sem conta" },
          ...contas.map((c) => ({ value: c.id, label: c.name })),
          ...(contaAtual && !contas.some((c) => c.id === contaAtual)
            ? [{ value: contaAtual, label: "Conta arquivada" }]
            : []),
        ]}
      />
      <SubmitButton variant="soft" pendingText="Trocando…">
        Trocar conta
      </SubmitButton>
    </ActionForm>
  );
}
