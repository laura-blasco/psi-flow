import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { formatBRL } from "@/lib/format/money";
import { setOfficeArchived } from "@/modules/consultorios/actions";
import { CostForm } from "@/modules/consultorios/cost-form";
import { CostList } from "@/modules/consultorios/cost-list";
import { totalMonthlyCents } from "@/modules/consultorios/costs";
import { OfficeForm } from "@/modules/consultorios/office-form";
import { ArchiveButton } from "@/ui/archive-button";
import { Card } from "@/ui/card";
import { Disclosure } from "@/ui/disclosure";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Consultório" };

export default async function ConsultorioPage({ params }: PageProps<"/ajustes/consultorios/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { supabase } = await requireWorkspace();
  const [{ data: office }, { data: costs }] = await Promise.all([
    supabase
      .from("offices")
      .select("id, name, kind, hourly_rate_cents, address, archived_at")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("costs")
      .select("id, description, amount_cents, kind, recurrence, due_day")
      .eq("office_id", id)
      .is("archived_at", null)
      .order("description"),
  ]);
  if (!office) notFound();

  const officeCosts = costs ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        title={office.name}
        eyebrow={office.archived_at ? "Consultório arquivado" : "Consultório"}
        back={{ href: "/ajustes/consultorios", label: "Consultórios" }}
      />

      <section aria-labelledby="titulo-custos" className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="titulo-custos" className="text-sm font-semibold text-ink-muted">
            Custos de manutenção
          </h2>
          <span className="text-sm font-semibold tabular-nums">{formatBRL(totalMonthlyCents(officeCosts))}/mês</span>
        </div>
        <CostList costs={officeCosts} officeId={office.id} />
        <Disclosure
          defaultOpen={officeCosts.length === 0}
          summary={
            <span className="flex items-center gap-2 font-semibold text-brand">
              <Plus aria-hidden className="size-5" /> Novo custo
            </span>
          }
        >
          <CostForm officeId={office.id} />
        </Disclosure>
      </section>

      <section aria-labelledby="titulo-dados" className="space-y-3">
        <h2 id="titulo-dados" className="text-sm font-semibold text-ink-muted">
          Dados do consultório
        </h2>
        <Card>
          <OfficeForm office={office} />
        </Card>
      </section>

      <ArchiveButton
        id={office.id}
        archived={Boolean(office.archived_at)}
        action={setOfficeArchived}
        label="consultório"
      />
    </div>
  );
}
