import { Trash2 } from "lucide-react";

import { centsToInput } from "@/lib/format/money";
import type { Tables } from "@/lib/supabase/database.types";
import { ActionForm, FormField, FormSelect, SubmitButton } from "@/ui/form/action-form";

import { deleteCost, saveCost } from "./actions";
import { COST_KIND_LABEL, COST_RECURRENCE_LABEL } from "./labels";

const KIND_OPTIONS = Object.entries(COST_KIND_LABEL).map(([value, label]) => ({ value, label }));
const RECURRENCE_OPTIONS = Object.entries(COST_RECURRENCE_LABEL).map(([value, label]) => ({ value, label }));

type Cost = Pick<Tables<"costs">, "id" | "description" | "amount_cents" | "kind" | "recurrence" | "due_day">;

/** Formulário de custo: de um consultório (officeId) ou geral (sem officeId). */
export function CostForm({ officeId, cost }: { officeId?: string; cost?: Cost }) {
  const prefix = cost ? `custo-${cost.id}` : `novo-custo-${officeId ?? "geral"}`;
  return (
    <div className="space-y-3">
      <ActionForm action={saveCost} resetOnSuccess={!cost} className="space-y-4">
        {cost && <input type="hidden" name="id" value={cost.id} />}
        <input type="hidden" name="officeId" value={officeId ?? ""} />
        <FormField
          id={`${prefix}-descricao`}
          label="Descrição"
          name="description"
          required
          placeholder={officeId ? "Ex.: Aluguel, condomínio, limpeza" : "Ex.: Anuidade CRP, contador"}
          defaultValue={cost?.description}
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            id={`${prefix}-valor`}
            label="Valor (R$)"
            name="amount"
            inputMode="decimal"
            required
            placeholder="0,00"
            defaultValue={centsToInput(cost?.amount_cents)}
          />
          <FormSelect
            id={`${prefix}-recorrencia`}
            label="Recorrência"
            name="recurrence"
            options={RECURRENCE_OPTIONS}
            defaultValue={cost?.recurrence ?? "monthly"}
          />
          <FormSelect
            id={`${prefix}-tipo`}
            label="Tipo"
            name="kind"
            options={KIND_OPTIONS}
            defaultValue={cost?.kind ?? "fixed"}
          />
          <FormField
            id={`${prefix}-vencimento`}
            label="Vence no dia"
            name="dueDay"
            inputMode="numeric"
            placeholder="Ex.: 10"
            defaultValue={cost?.due_day ?? ""}
          />
        </div>
        <SubmitButton className="w-full sm:w-auto">{cost ? "Salvar custo" : "Adicionar custo"}</SubmitButton>
      </ActionForm>
      {cost && (
        <ActionForm action={deleteCost} showSuccess={false}>
          <input type="hidden" name="id" value={cost.id} />
          <SubmitButton variant="ghost" pendingText="Removendo…" className="px-3">
            <Trash2 aria-hidden className="size-4" />
            Remover custo
          </SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
