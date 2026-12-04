import { ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, formatBRL } from "@/lib/format/money";
import { CostForm } from "@/modules/consultorios/cost-form";
import { CostList } from "@/modules/consultorios/cost-list";
import { totalMonthlyCents } from "@/modules/consultorios/costs";
import { OFFICE_KIND_LABEL } from "@/modules/consultorios/labels";
import { OfficeForm } from "@/modules/consultorios/office-form";
import { Card } from "@/ui/card";
import { Disclosure } from "@/ui/disclosure";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Consultórios e custos" };

export default async function ConsultoriosPage() {
  const { supabase } = await requireWorkspace();
  const [{ data: offices }, { data: costs }] = await Promise.all([
    supabase.from("offices").select("id, name, kind, hourly_rate_cents, archived_at").order("name"),
    supabase
      .from("costs")
      .select("id, office_id, description, amount_cents, kind, recurrence, due_day")
      .is("archived_at", null)
      .order("description"),
  ]);

  const allCosts = costs ?? [];
  const active = (offices ?? []).filter((o) => !o.archived_at);
  const archived = (offices ?? []).filter((o) => o.archived_at);
  const generalCosts = allCosts.filter((c) => !c.office_id);
  const costsOf = (officeId: string) => allCosts.filter((c) => c.office_id === officeId);
  const activeIds = new Set(active.map((o) => o.id));
  const total = totalMonthlyCents(allCosts.filter((c) => !c.office_id || activeIds.has(c.office_id)));

  return (
    <div className="space-y-8">
      <PageHeader title="Consultórios e custos" back={{ href: "/ajustes", label: "Ajustes" }} />

      <Card className="flex items-center justify-between gap-4">
        <span className="text-sm text-ink-muted">Custos estimados por mês</span>
        <span className="text-xl font-bold tabular-nums">{formatBRL(total)}</span>
      </Card>

      <section aria-labelledby="titulo-consultorios" className="space-y-3">
        <h2 id="titulo-consultorios" className="text-sm font-semibold text-ink-muted">
          Consultórios
        </h2>
        <ul className="space-y-3">
          {active.map((office) => (
            <li key={office.id}>
              <Link href={`/ajustes/consultorios/${office.id}`} className="block rounded-card">
                <Card className="flex items-center gap-4 transition-shadow hover:shadow-raised-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{office.name}</span>
                    <span className="block text-xs text-ink-muted">
                      {OFFICE_KIND_LABEL[office.kind]}
                      {office.hourly_rate_cents !== null && (
                        <span className="whitespace-nowrap"> · {formatBRL(cents(office.hourly_rate_cents))}/hora</span>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold tabular-nums">
                      {formatBRL(totalMonthlyCents(costsOf(office.id)))}
                    </span>
                    <span className="block text-xs text-ink-muted">por mês</span>
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
        <Disclosure
          summary={
            <span className="flex items-center gap-2 font-semibold text-brand">
              <Plus aria-hidden className="size-5" /> Novo consultório
            </span>
          }
        >
          <OfficeForm />
        </Disclosure>
      </section>

      <section aria-labelledby="titulo-custos-gerais" className="space-y-3">
        <div>
          <h2 id="titulo-custos-gerais" className="text-sm font-semibold text-ink-muted">
            Custos gerais
          </h2>
          <p className="text-xs text-ink-muted">Não dependem de um consultório: CRP, contador, software, supervisão.</p>
        </div>
        <CostList costs={generalCosts} />
        <Disclosure
          summary={
            <span className="flex items-center gap-2 font-semibold text-brand">
              <Plus aria-hidden className="size-5" /> Novo custo geral
            </span>
          }
        >
          <CostForm />
        </Disclosure>
      </section>

      {archived.length > 0 && (
        <section aria-labelledby="titulo-arquivados" className="space-y-3">
          <h2 id="titulo-arquivados" className="text-sm font-semibold text-ink-muted">
            Arquivados
          </h2>
          <ul className="space-y-2">
            {archived.map((office) => (
              <li key={office.id}>
                <Link
                  href={`/ajustes/consultorios/${office.id}`}
                  className="flex min-h-11 items-center justify-between rounded-xl px-4 text-sm text-ink-muted hover:text-ink"
                >
                  {office.name}
                  <ChevronRight aria-hidden className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
