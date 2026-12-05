import { Plus } from "lucide-react";
import type { Metadata } from "next";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { setServiceArchived } from "@/modules/servicos/actions";
import { KIND_LABEL, PRICING_LABEL, describeService } from "@/modules/servicos/cobranca";
import { ServiceForm, type ServiceFormValue } from "@/modules/servicos/service-form";
import { ArchiveButton } from "@/ui/archive-button";
import { Disclosure } from "@/ui/disclosure";
import { PageHeader } from "@/ui/page-header";
import { EmptyState } from "@/ui/empty-state";

export const metadata: Metadata = { title: "Serviços" };

type Service = ServiceFormValue & { archived_at: string | null; office: { name: string } | null };
type Office = { id: string; name: string };

function ServiceItem({ service, offices }: { service: Service; offices: Office[] }) {
  const detail =
    service.kind === "room_rental"
      ? `${KIND_LABEL.room_rental}${service.office ? ` · ${service.office.name}` : ""}`
      : `${PRICING_LABEL[service.pricing]}${service.pricing === "per_hour" ? "" : ` · ${service.duration_minutes} min`}`;
  return (
    <Disclosure
      summary={
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0">
            <span className="block truncate font-semibold">{service.name}</span>
            <span className="block text-xs text-ink-muted">{detail}</span>
          </span>
          <span className="shrink-0 text-right font-semibold tabular-nums">
            {describeService({
              pricing: service.pricing,
              priceCents: service.price_cents,
              packageSessions: service.package_sessions,
              durationMinutes: service.duration_minutes,
            }).replace(/ · \d+ min$/, "")}
          </span>
        </span>
      }
    >
      <div className="space-y-4">
        <ServiceForm service={service} offices={offices} />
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

function Group({ title, services, offices }: { title: string; services: Service[]; offices: Office[] }) {
  if (!services.length) return null;
  const id = `grupo-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-sm font-semibold text-ink-muted">
        {title}
      </h2>
      <ul className="space-y-3">
        {services.map((service) => (
          <li key={service.id}>
            <ServiceItem service={service} offices={offices} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function ServicosPage() {
  const { supabase } = await requireWorkspace();
  const [{ data }, { data: officeRows }] = await Promise.all([
    supabase
      .from("services")
      .select(
        "id, name, kind, pricing, duration_minutes, price_cents, package_sessions, office_id, archived_at, office:offices(name)",
      )
      .order("name"),
    supabase.from("offices").select("id, name, kind").is("archived_at", null).order("name"),
  ]);
  // Sublocação é de sala física: o consultório virtual não entra.
  const offices = (officeRows ?? []).filter((o) => o.kind !== "virtual").map((o) => ({ id: o.id, name: o.name }));
  const all: Service[] = data ?? [];
  const active = all.filter((s) => !s.archived_at);
  const archived = all.filter((s) => s.archived_at);

  return (
    <div className="space-y-8">
      <PageHeader title="Serviços" back={{ href: "/ajustes", label: "Ajustes" }} />
      <p className="text-sm text-ink-muted">
        Cadastre atendimentos por sessão ou por hora, pacotes com vários encontros e a sublocação da sua sala. Tudo vira
        entrada no financeiro. Mudar um valor aqui não altera o que já foi marcado.
      </p>

      {active.length === 0 && <EmptyState>Nenhum serviço ainda. Comece pelo principal.</EmptyState>}
      <Group
        title="Atendimentos"
        services={active.filter((s) => s.kind === "session" && s.pricing !== "package")}
        offices={offices}
      />
      <Group
        title="Pacotes"
        services={active.filter((s) => s.kind === "session" && s.pricing === "package")}
        offices={offices}
      />
      <Group title="Sublocação de sala" services={active.filter((s) => s.kind === "room_rental")} offices={offices} />

      <Disclosure
        defaultOpen={active.length === 0}
        summary={
          <span className="flex items-center gap-2 font-semibold text-brand">
            <Plus aria-hidden className="size-5" /> Novo serviço
          </span>
        }
      >
        <ServiceForm offices={offices} />
      </Disclosure>

      <Group title="Arquivados" services={archived} offices={offices} />
    </div>
  );
}
