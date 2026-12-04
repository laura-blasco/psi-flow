import { Archive, ArchiveRestore } from "lucide-react";

import type { FormState } from "@/lib/forms/form-state";

import { ActionForm, SubmitButton } from "./form/action-form";

/** Arquivar ou reativar um cadastro (some das listas, mas o histórico fica). */
export function ArchiveButton({
  id,
  archived,
  action,
  label,
}: {
  id: string;
  archived: boolean;
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  label: string;
}) {
  return (
    <ActionForm action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="archived" value={archived ? "false" : "true"} />
      <SubmitButton variant="soft" pendingText="Aguarde…">
        {archived ? <ArchiveRestore aria-hidden className="size-4" /> : <Archive aria-hidden className="size-4" />}
        {archived ? `Reativar ${label}` : `Arquivar ${label}`}
      </SubmitButton>
    </ActionForm>
  );
}
