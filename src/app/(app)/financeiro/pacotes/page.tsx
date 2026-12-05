import { CircleDollarSign, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, centsToInput, formatBRL } from "@/lib/format/money";
import { formatDayLabel, instantToZoned, todayIn } from "@/modules/agenda/time";
import { cancelPackage, deletePackage, sellPackage, setPackagePaid, updatePackage } from "@/modules/pacotes/actions";
import { describeService, describeUsage, packageUsage, type MeetingStatus } from "@/modules/servicos/cobranca";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { Disclosure } from "@/ui/disclosure";
import { EmptyState } from "@/ui/empty-state";
import { ActionForm, FormField, FormSelect, FormTextArea, SubmitButton } from "@/ui/form/action-form";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Pacotes" };

export default async function PacotesPage() {
  const { supabase, workspace } = await requireWorkspace();
  const tz = workspace.timezone;
  const [{ data: rows }, { data: services }, { data: patients }, { data: channels }] = await Promise.all([
    supabase
      .from("packages")
      .select(
        "id, name, kind, title, sessions_total, price_cents, net_cents, sold_at, paid_at, cancelled_at, expected_payment_on, notes, patient:patients(full_name), appointments(status)",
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
        Cada pacote entra no financeiro uma vez, na data da venda, com o valor fechado. As consultas do pacote só contam
        encontros. Para marcar, escolha o serviço do pacote na agenda.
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
              <PackageCard p={p} tz={tz} />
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
                <PackageCard p={p} tz={tz} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

type PackageRow = {
  id: string;
  name: string;
  kind: "session" | "room_rental";
  title: string | null;
  sessions_total: number;
  price_cents: number;
  net_cents: number | null;
  sold_at: string;
  paid_at: string | null;
  cancelled_at: string | null;
  expected_payment_on: string | null;
  notes: string | null;
  patient: { full_name: string } | null;
  usage: ReturnType<typeof packageUsage>;
};

function PackageCard({ p, tz }: { p: PackageRow; tz: string }) {
  const who = p.patient?.full_name ?? p.title ?? "Sem nome";
  const soldOn = instantToZoned(p.sold_at, tz).date;
  const pct = Math.min(100, Math.round((p.usage.used / Math.max(1, p.usage.total)) * 100));
  return (
    <Card className={cn("space-y-3", p.cancelled_at && "opacity-75")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{who}</p>
          <p className="text-xs text-ink-muted">
            {p.name}
            {p.kind === "room_rental" ? " · sublocação" : ""} · vendido em {formatDayLabel(soldOn)}
            {p.cancelled_at ? " · cancelado" : ""}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold tabular-nums">{formatBRL(cents(p.price_cents))}</p>
          {p.net_cents !== null && p.net_cents !== p.price_cents && (
            <p className="text-xs text-ink-muted tabular-nums">líquido {formatBRL(cents(p.net_cents))}</p>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <div
          role="progressbar"
          aria-label="Encontros usados"
          aria-valuemin={0}
          aria-valuemax={p.usage.total}
          aria-valuenow={p.usage.used}
          className="h-2 overflow-hidden rounded-full bg-line/60"
        >
          {/* Largura em classes (a CSP bloqueia style inline). */}
          <div className={cn("h-full rounded-full bg-brand", widthClass(pct))} />
        </div>
        <p className="text-xs text-ink-muted">
          {describeUsage(p.usage)}
          {p.usage.happened > 0
            ? ` · ${p.usage.happened} já ${p.usage.happened === 1 ? "aconteceu" : "aconteceram"}`
            : ""}
          {p.usage.remaining > 0 && !p.cancelled_at
            ? ` · ${p.usage.remaining === 1 ? "falta 1" : `faltam ${p.usage.remaining}`}`
            : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <form action={setPackagePaid}>
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="paid" value={p.paid_at ? "false" : "true"} />
          <button
            type="submit"
            aria-pressed={Boolean(p.paid_at)}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-all",
              p.paid_at ? "bg-brand text-on-brand shadow-inset" : "bg-surface text-ink shadow-raised-sm",
            )}
          >
            <CircleDollarSign aria-hidden className="size-4" />
            {p.paid_at ? "Pago" : "Marcar como pago"}
          </button>
        </form>
        <span className="text-xs text-ink-muted">
          {p.paid_at
            ? `Recebido em ${formatDayLabel(instantToZoned(p.paid_at, tz).date)}`
            : p.expected_payment_on && !p.cancelled_at
              ? `Previsto para ${formatDayLabel(p.expected_payment_on)}`
              : ""}
        </span>
      </div>

      <Disclosure summary={<span className="text-sm font-semibold text-brand">Editar pacote</span>}>
        <div className="space-y-4">
          <ActionForm action={updatePackage} className="space-y-4">
            <input type="hidden" name="id" value={p.id} />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                id={`pacote-${p.id}-valor`}
                label="Valor (R$)"
                name="price"
                inputMode="decimal"
                required
                defaultValue={centsToInput(p.price_cents)}
              />
              <FormField
                id={`pacote-${p.id}-encontros`}
                label="Encontros"
                name="sessionsTotal"
                inputMode="numeric"
                required
                defaultValue={p.sessions_total}
              />
            </div>
            <FormField
              id={`pacote-${p.id}-data`}
              label="Data da venda"
              name="soldOn"
              type="date"
              required
              defaultValue={soldOn}
            />
            <FormTextArea
              id={`pacote-${p.id}-obs`}
              label="Observação (opcional)"
              name="notes"
              rows={2}
              maxLength={500}
              defaultValue={p.notes ?? ""}
            />
            <SubmitButton className="w-full sm:w-auto">Salvar pacote</SubmitButton>
          </ActionForm>
          {p.usage.used === 0 ? (
            <ActionForm action={deletePackage}>
              <input type="hidden" name="id" value={p.id} />
              <SubmitButton variant="ghost" pendingText="Apagando…" className="text-danger">
                Apagar pacote (nenhum encontro usado)
              </SubmitButton>
            </ActionForm>
          ) : (
            !p.cancelled_at && (
              <ActionForm action={cancelPackage}>
                <input type="hidden" name="id" value={p.id} />
                <SubmitButton variant="ghost" pendingText="Cancelando…" className="text-danger">
                  Cancelar pacote e as consultas agendadas dele
                </SubmitButton>
              </ActionForm>
            )
          )}
        </div>
      </Disclosure>
    </Card>
  );
}

/** Classes fixas de largura (Tailwind precisa vê-las escritas). */
const WIDTHS = [
  "w-0",
  "w-1/12",
  "w-2/12",
  "w-3/12",
  "w-4/12",
  "w-5/12",
  "w-6/12",
  "w-7/12",
  "w-8/12",
  "w-9/12",
  "w-10/12",
  "w-11/12",
  "w-full",
] as const;
function widthClass(pct: number): string {
  return WIDTHS[Math.round((pct / 100) * 12)] ?? "w-0";
}
