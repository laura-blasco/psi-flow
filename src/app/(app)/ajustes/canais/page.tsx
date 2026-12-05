import { Plus } from "lucide-react";
import type { Metadata } from "next";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { cents, centsToInput, formatBRL } from "@/lib/format/money";
import { bpsToInput, formatBps } from "@/lib/format/percent";
import type { Tables } from "@/lib/supabase/database.types";
import { saveChannel, setChannelArchived } from "@/modules/canais/actions";
import { CHANNEL_KIND_LABEL } from "@/modules/canais/labels";
import { ArchiveButton } from "@/ui/archive-button";
import { Disclosure } from "@/ui/disclosure";
import { ActionForm, FormField, FormSelect, SubmitButton } from "@/ui/form/action-form";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Canais de atendimento" };

const KIND_OPTIONS = Object.entries(CHANNEL_KIND_LABEL).map(([value, label]) => ({ value, label }));

type Channel = Pick<
  Tables<"channels">,
  "id" | "name" | "kind" | "fee_bps" | "fee_fixed_cents" | "payout_days" | "archived_at" | "account_id"
>;
type ContaOpcao = { id: string; name: string };

function ChannelForm({ channel, contas }: { channel?: Channel; contas: readonly ContaOpcao[] }) {
  const prefix = channel ? `canal-${channel.id}` : "novo-canal";
  return (
    <ActionForm action={saveChannel} resetOnSuccess={!channel} className="space-y-4">
      {channel && <input type="hidden" name="id" value={channel.id} />}
      <FormField
        id={`${prefix}-nome`}
        label="Nome"
        name="name"
        required
        placeholder="Ex.: Plataforma X, Unimed"
        defaultValue={channel?.name}
      />
      <FormSelect
        id={`${prefix}-tipo`}
        label="Tipo"
        name="kind"
        options={KIND_OPTIONS}
        defaultValue={channel?.kind ?? "platform"}
      />
      <div className="grid grid-cols-2 gap-4">
        <FormField
          id={`${prefix}-taxa`}
          label="Taxa (%)"
          name="feePercent"
          inputMode="decimal"
          placeholder="0"
          defaultValue={channel ? bpsToInput(channel.fee_bps) : ""}
        />
        <FormField
          id={`${prefix}-taxa-fixa`}
          label="Taxa fixa (R$)"
          name="feeFixed"
          inputMode="decimal"
          placeholder="0,00"
          defaultValue={channel?.fee_fixed_cents ? centsToInput(channel.fee_fixed_cents) : ""}
        />
      </div>
      <FormField
        id={`${prefix}-prazo`}
        label="Prazo para receber (dias)"
        name="payoutDays"
        inputMode="numeric"
        placeholder="0"
        hint="Quantos dias depois do atendimento o dinheiro cai na conta."
        defaultValue={channel?.payout_days ?? ""}
      />
      {contas.length > 0 ? (
        <FormSelect
          id={`${prefix}-conta`}
          label="Repasse cai na conta (opcional)"
          name="accountId"
          defaultValue={channel?.account_id ?? ""}
          options={[{ value: "", label: "Conta padrão" }, ...contas.map((c) => ({ value: c.id, label: c.name }))]}
        />
      ) : (
        channel?.account_id && <input type="hidden" name="accountId" value={channel.account_id} />
      )}
      <SubmitButton className="w-full sm:w-auto">{channel ? "Salvar canal" : "Adicionar canal"}</SubmitButton>
    </ActionForm>
  );
}

function describeFees(channel: Channel): string {
  const parts: string[] = [];
  if (channel.fee_bps) parts.push(formatBps(channel.fee_bps));
  if (channel.fee_fixed_cents) parts.push(formatBRL(cents(channel.fee_fixed_cents)));
  const fees = parts.length ? `taxa ${parts.join(" + ")}` : "sem taxa";
  const payout = channel.payout_days ? `recebe em ${channel.payout_days} dias` : "recebe na hora";
  return `${fees} · ${payout}`;
}

function ChannelItem({ channel, contas }: { channel: Channel; contas: readonly ContaOpcao[] }) {
  const conta = contas.find((c) => c.id === channel.account_id);
  return (
    <Disclosure
      summary={
        <span className="block min-w-0">
          <span className="block truncate font-semibold">{channel.name}</span>
          <span className="block text-xs text-ink-muted">
            {CHANNEL_KIND_LABEL[channel.kind]} · {describeFees(channel)}
            {conta && ` · cai em ${conta.name}`}
          </span>
        </span>
      }
    >
      <div className="space-y-4">
        <ChannelForm channel={channel} contas={contas} />
        <ArchiveButton
          id={channel.id}
          archived={Boolean(channel.archived_at)}
          action={setChannelArchived}
          label="canal"
        />
      </div>
    </Disclosure>
  );
}

export default async function CanaisPage() {
  const { supabase } = await requireWorkspace();
  const [{ data }, { data: contasData }] = await Promise.all([
    supabase
      .from("channels")
      .select("id, name, kind, fee_bps, fee_fixed_cents, payout_days, archived_at, account_id")
      .order("name"),
    supabase.from("accounts").select("id, name").is("archived_at", null).order("name"),
  ]);
  const contas = contasData ?? [];
  const active = (data ?? []).filter((c) => !c.archived_at);
  const archived = (data ?? []).filter((c) => c.archived_at);

  return (
    <div className="space-y-8">
      <PageHeader title="Canais de atendimento" back={{ href: "/ajustes", label: "Ajustes" }} />
      <p className="text-sm text-ink-muted">
        De onde vêm os atendimentos: particular, plataformas (intermediadores) e planos de saúde, com as taxas e o prazo
        de cada um.
      </p>

      <section aria-label="Canais ativos" className="space-y-3">
        <ul className="space-y-3">
          {active.map((channel) => (
            <li key={channel.id}>
              <ChannelItem channel={channel} contas={contas} />
            </li>
          ))}
        </ul>
        <Disclosure
          summary={
            <span className="flex items-center gap-2 font-semibold text-brand">
              <Plus aria-hidden className="size-5" /> Novo canal
            </span>
          }
        >
          <ChannelForm contas={contas} />
        </Disclosure>
      </section>

      {archived.length > 0 && (
        <section aria-labelledby="canais-arquivados" className="space-y-3">
          <h2 id="canais-arquivados" className="text-sm font-semibold text-ink-muted">
            Arquivados
          </h2>
          <ul className="space-y-3">
            {archived.map((channel) => (
              <li key={channel.id}>
                <ChannelItem channel={channel} contas={contas} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
