import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { createPatient } from "@/modules/pacientes/actions";
import { PatientList } from "@/modules/pacientes/patient-list";
import { Card } from "@/ui/card";
import { ActionForm, FormField, SubmitButton } from "@/ui/form/action-form";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Pacientes" };

export default async function PacientesPage({ searchParams }: PageProps<"/pacientes">) {
  const params = await searchParams;
  const showArchived = params.mostrar === "arquivadas";

  const { supabase } = await requireWorkspace();
  let query = supabase.from("patients").select("id, full_name, phone").order("full_name");
  query = showArchived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  const { data: patients } = await query;

  return (
    <div className="space-y-6">
      <PageHeader title={showArchived ? "Pacientes arquivadas" : "Pacientes"} eyebrow="Perfis">
        <Link
          href={showArchived ? "/pacientes" : "/pacientes?mostrar=arquivadas"}
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-brand underline-offset-4 hover:underline"
        >
          {showArchived ? "Ver ativas" : "Ver arquivadas"}
        </Link>
      </PageHeader>

      {params.apagada === "1" && (
        <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-strong">
          Cadastro apagado definitivamente.
        </p>
      )}

      {!showArchived && (
        <Card>
          <ActionForm action={createPatient} resetOnSuccess className="space-y-3">
            <div className="flex items-end gap-3">
              <FormField
                id="nova-paciente-nome"
                label="Cadastro rápido"
                name="fullName"
                required
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="done"
                placeholder="Nome da paciente"
                className="flex-1"
              />
              <SubmitButton pendingText="…" className="shrink-0">
                Adicionar
              </SubmitButton>
            </div>
            <p className="text-xs text-ink-muted">Só o nome basta. Contato, links e comentários ficam no perfil.</p>
          </ActionForm>
        </Card>
      )}

      <PatientList
        patients={patients ?? []}
        emptyText={showArchived ? "Nenhuma paciente arquivada." : "Nenhuma paciente ainda. Digite um nome acima."}
      />
    </div>
  );
}
