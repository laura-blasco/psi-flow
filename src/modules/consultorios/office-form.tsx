import { centsToInput } from "@/lib/format/money";
import type { Tables } from "@/lib/supabase/database.types";
import { ActionForm, FormField, FormSelect, SubmitButton } from "@/ui/form/action-form";

import { saveOffice } from "./actions";
import { OFFICE_KIND_LABEL } from "./labels";

const KIND_OPTIONS = Object.entries(OFFICE_KIND_LABEL).map(([value, label]) => ({ value, label }));

type Office = Pick<Tables<"offices">, "id" | "name" | "kind" | "hourly_rate_cents" | "address">;

export function OfficeForm({ office }: { office?: Office }) {
  const prefix = office ? `consultorio-${office.id}` : "novo-consultorio";
  return (
    <ActionForm action={saveOffice} resetOnSuccess={!office} className="space-y-4">
      {office && <input type="hidden" name="id" value={office.id} />}
      <FormField
        id={`${prefix}-nome`}
        label="Nome"
        name="name"
        required
        placeholder="Ex.: Sala Centro"
        defaultValue={office?.name}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormSelect
          id={`${prefix}-tipo`}
          label="Tipo"
          name="kind"
          options={KIND_OPTIONS}
          defaultValue={office?.kind ?? "own"}
        />
        <FormField
          id={`${prefix}-hora`}
          label="Valor por hora (se sublocada)"
          name="hourlyRate"
          inputMode="decimal"
          placeholder="Ex.: 35,00"
          hint="Só para sala sublocada por hora."
          defaultValue={centsToInput(office?.hourly_rate_cents)}
        />
      </div>
      <FormField
        id={`${prefix}-endereco`}
        label="Endereço (opcional)"
        name="address"
        autoComplete="off"
        defaultValue={office?.address ?? ""}
      />
      <SubmitButton className="w-full sm:w-auto">
        {office ? "Salvar consultório" : "Adicionar consultório"}
      </SubmitButton>
    </ActionForm>
  );
}
