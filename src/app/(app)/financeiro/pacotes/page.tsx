import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { todayIn } from "@/modules/agenda/time";
import { sellPackage } from "@/modules/pacotes/actions";
import { carregarOpcoesDePagamento } from "@/modules/contas/dados";
import { PackageCard } from "@/modules/pacotes/package-card";
import { describeService, packageUsage, type MeetingStatus } from "@/modules/servicos/cobranca";
import { Disclosure } from "@/ui/disclosure";
import { EmptyState } from "@/ui/empty-state";
import { ActionForm, FormField, FormSelect, SubmitButton } from "@/ui/form/action-form";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Pacotes" };

export default async function PacotesPage() {
  const { supabase, workspace } = await requireWorkspace();
  const tz = workspace.timezone;
  const [{ data: rows }, { data: services }, { data: patients }, { data: channels }, pagamento] = await Promise.all([
    supabase
      .from("packages")
      .select(
        "id, name, kind, title, sessions_total, price_cents, net_cents, sold_at, paid_at, cancelled_at, expected_payment_on, notes, channel_id, account_id, patient:patients(full_name), appointments(status)",
      )
      .order("sold_at", { ascending: false })
      .limit(300),
    supabase
      .from("services")
      .select("id, name, kind, pricing, price_cents, package_sessions, duration_minutes")
      .eq("pricing", "package")
      .is("archived_at", null)
      .order("name"),
    supabase.from("patients").select("id, full_name").is("archived_at", null).order("full_name"),
    supabase.from("channels").select("id, name").is("archived_at", null).order("name"),
    carregarOpcoesDePagamento(supabase),
  ]);

  const packages = (rows ?? []).map((p) => ({
    ...p,
    usage: packageUsage(
      p.sessions_total,
      p.appointments.map((a) => a.status as MeetingStatus),
    ),
  }));
  // Em andamento: não cancelado e com encontro sobrando ou pagamento pendente.
  const open = packages.filter((p) => !p.cancelled_at && (p.usage.remaining > 0 || !p.paid_at));
  const closed = packages.filter((p) => !open.includes(p));
  const today = todayIn(tz);

  return (
    <div className="space-y-8">
      <PageHeader title="Pacotes" eyebrow="Financeiro" back={{ href: "/financeiro", label: "Financeiro" }} />
      <p className="text-sm text-ink-muted">
        Cada pacote entra no financeiro uma vez, na data da venda, com o valor fechado. Os atendimentos do pacote só
        contam encontros. Para marcar, escolha o serviço do pacote na agenda.
      </p>

      {(services ?? []).length === 0 ? (
        <EmptyState>
          Crie um serviço do tipo pacote em{" "}
          <Link href="/ajustes/servicos" className="font-semibold text-brand underline">
            Ajustes › Serviços
          </Link>{" "}
          (por exemplo, 4 sessões por R$ 600,00).
        </EmptyState>
      ) : (
        <Disclosure
          defaultOpen={packages.length === 0}
          summary={
            <span className="flex items-center gap-2 font-semibold text-brand">
              <Plus aria-hidden className="size-5" /> Vender pacote
            </span>
          }
        >
          <ActionForm action={sellPackage} resetOnSuccess className="space-y-4">
            <FormSelect
              label="Pacote"
              name="serviceId"
              defaultValue={services?.[0]?.id}
              options={(services ?? []).map((s) => ({
                value: s.id,
                label: `${s.name} · ${describeService({
                  pricing: s.pricing,
                  priceCents: s.price_cents,
                  packageSessions: s.package_sessions,
                  durationMinutes: s.duration_minutes,
                })}`,
              }))}
            />
            <FormSelect
              label="Paciente"
              name="patientId"
              defaultValue=""
              options={[
                { value: "", label: "Não é paciente (ex.: quem subloca)" },
                ...(patients ?? []).map((p) => ({ value: p.id, label: p.full_name })),
              ]}
            />
            <FormField
              label="Quem contratou (se não for paciente)"
              name="title"
              autoComplete="off"
              maxLength={120}
              placeholder="Ex.: Dra. Paula"
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                label="Valor (R$)"
                name="price"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Do serviço"
              />
              <FormField label="Data da venda" name="soldOn" type="date" required defaultValue={today} />
            </div>
            <FormSelect
              label="Canal (particular, plataforma, plano)"
              name="channelId"
              defaultValue=""
              options={[
                { value: "", label: "Não informar" },
                ...(channels ?? []).map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
              <input type="checkbox" name="paid" className="size-5 accent-brand" />
              Já recebi o pagamento
            </label>
            <SubmitButton className="w-full sm:w-auto">Registrar pacote</SubmitButton>
          </ActionForm>
        </Disclosure>
      )}

      <section aria-labelledby="pacotes-abertos" className="space-y-3">
        <h2 id="pacotes-abertos" className="text-sm font-semibold text-ink-muted">
          Em andamento
        </h2>
        {open.length === 0 && <EmptyState>Nenhum pacote em andamento.</EmptyState>}
        <ul className="space-y-3">
          {open.map((p) => (
            <li key={p.id}>
              <PackageCard p={p} tz={tz} pagamento={pagamento} />
            </li>
          ))}
        </ul>
      </section>

      {closed.length > 0 && (
        <section aria-labelledby="pacotes-encerrados" className="space-y-3">
          <h2 id="pacotes-encerrados" className="text-sm font-semibold text-ink-muted">
            Encerrados e cancelados
          </h2>
          <ul className="space-y-3">
            {closed.map((p) => (
              <li key={p.id}>
                <PackageCard p={p} tz={tz} pagamento={pagamento} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
