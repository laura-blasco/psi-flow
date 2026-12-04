import { Plus } from "lucide-react";
import type { Metadata } from "next";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, centsToInput, formatBRL } from "@/lib/format/money";
import type { Tables } from "@/lib/supabase/database.types";
import { saveService, setServiceArchived } from "@/modules/servicos/actions";
import { ArchiveButton } from "@/ui/archive-button";
import { Disclosure } from "@/ui/disclosure";
import { ActionForm, FormField, SubmitButton } from "@/ui/form/action-form";
import { PageHeader } from "@/ui/page-header";
import { EmptyState } from "@/ui/empty-state";

export const metadata: Metadata = { title: "Serviços" };

type Service = Pick<Tables<"services">, "id" | "name" | "duration_minutes" | "price_cents" | "archived_at">;

function ServiceForm({ service }: { service?: Service }) {
  const prefix = service ? `servico-${service.id}` : "novo-servico";
  return (
    <ActionForm action={saveService} resetOnSuccess={!service} className="space-y-4">
      {service && <input type="hidden" name="id" value={service.id} />}
      <FormField
        id={`${prefix}-nome`}
        label="Nome"
        name="name"
        required
        placeholder="Ex.: Sessão individual"
        defaultValue={service?.name}
      />
      <div className="grid grid-cols-2 gap-4">
        <FormField
          id={`${prefix}-duracao`}
          label="Duração (min)"
          name="durationMinutes"
          inputMode="numeric"
          required
          defaultValue={service?.duration_minutes ?? 50}
        />
        <FormField
          id={`${prefix}-valor`}
          label="Valor (R$)"
          name="price"
          inputMode="decimal"
          required
          placeholder="0,00"
          defaultValue={centsToInput(service?.price_cents)}
        />
      </div>
      <SubmitButton className="w-full sm:w-auto">{service ? "Salvar serviço" : "Adicionar serviço"}</SubmitButton>
    </ActionForm>
  );
}

function ServiceItem({ service }: { service: Service }) {
  return (
    <Disclosure
      summary={
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0">
            <span className="block truncate font-semibold">{service.name}</span>
            <span className="block text-xs text-ink-muted">{service.duration_minutes} min</span>
          </span>
          <span className="shrink-0 font-semibold tabular-nums">{formatBRL(cents(service.price_cents))}</span>
        </span>
      }
    >
      <div className="space-y-4">
        <ServiceForm service={service} />
        <ArchiveButton
          id={service.id}
          archived={Boolean(service.archived_at)}
          action={setServiceArchived}
          label="serviço"
        />
      </div>
    </Disclosure>
  );
}

export default async function ServicosPage() {
  const { supabase } = await requireWorkspace();
  const { data } = await supabase
    .from("services")
    .select("id, name, duration_minutes, price_cents, archived_at")
    .order("name");
  const active = (data ?? []).filter((s) => !s.archived_at);
  const archived = (data ?? []).filter((s) => s.archived_at);

  return (
    <div className="space-y-8">
      <PageHeader title="Serviços" back={{ href: "/ajustes", label: "Ajustes" }} />
      <p className="text-sm text-ink-muted">
        O valor de cada serviço é sugerido ao marcar uma consulta. Mudar o valor aqui não altera consultas já marcadas.
      </p>

      <section aria-label="Serviços ativos" className="space-y-3">
        {active.length === 0 && <EmptyState>Nenhum serviço ainda. Comece pelo principal.</EmptyState>}
        <ul className="space-y-3">
          {active.map((service) => (
            <li key={service.id}>
              <ServiceItem service={service} />
            </li>
          ))}
        </ul>
        <Disclosure
          defaultOpen={active.length === 0}
          summary={
            <span className="flex items-center gap-2 font-semibold text-brand">
              <Plus aria-hidden className="size-5" /> Novo serviço
            </span>
          }
        >
          <ServiceForm />
        </Disclosure>
      </section>

      {archived.length > 0 && (
        <section aria-labelledby="servicos-arquivados" className="space-y-3">
          <h2 id="servicos-arquivados" className="text-sm font-semibold text-ink-muted">
            Arquivados
          </h2>
          <ul className="space-y-3">
            {archived.map((service) => (
              <li key={service.id}>
                <ServiceItem service={service} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
