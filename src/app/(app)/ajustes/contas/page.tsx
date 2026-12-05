import { Plus, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { centsToInput } from "@/lib/format/money";
import { todayIn } from "@/modules/agenda/time";
import { saveConta, setContaArquivada } from "@/modules/contas/actions";
import { carregarContas, type Conta } from "@/modules/contas/dados";
import { TIPO_DE_CONTA } from "@/modules/contas/labels";
import { formatarSaldo } from "@/modules/contas/saldos";
import { ArchiveButton } from "@/ui/archive-button";
import { Disclosure } from "@/ui/disclosure";
import { ActionForm, FormField, FormSelect, SubmitButton } from "@/ui/form/action-form";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Contas e caixa" };

const TIPOS = Object.entries(TIPO_DE_CONTA).map(([value, t]) => ({ value, label: t.rotulo }));

const diaCurto = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const rotuloDoDia = (d: string) => diaCurto.format(new Date(`${d}T12:00:00Z`)).replace(/\./g, "");

function ContaForm({ conta, hoje, primeira }: { conta?: Conta; hoje: string; primeira?: boolean }) {
  const prefixo = conta ? `conta-${conta.id}` : "nova-conta";
  return (
    <ActionForm action={saveConta} resetOnSuccess={!conta} className="space-y-4">
      {conta && <input type="hidden" name="id" value={conta.id} />}
      <FormField
        id={`${prefixo}-nome`}
        label="Nome"
        name="name"
        required
        maxLength={60}
        autoComplete="off"
        placeholder="Ex.: Nubank PJ, Dinheiro do consultório"
        defaultValue={conta?.name}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormSelect
          id={`${prefixo}-tipo`}
          label="Tipo"
          name="kind"
          options={TIPOS}
          defaultValue={conta?.kind ?? "bank"}
        />
        <FormField
          id={`${prefixo}-banco`}
          label="Banco ou instituição (opcional)"
          name="bank"
          maxLength={60}
          autoComplete="off"
          placeholder="Ex.: Nubank, Mercado Pago"
          hint="Não precisa de agência nem número da conta."
          defaultValue={conta?.bank ?? ""}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id={`${prefixo}-saldo`}
          label="Saldo inicial (R$, opcional)"
          name="openingBalance"
          inputMode="text"
          autoComplete="off"
          placeholder="0,00"
          hint="O que tinha na conta no dia ao lado. Negativo: use o sinal de menos."
          defaultValue={
            conta?.opening_balance_cents
              ? `${conta.opening_balance_cents < 0 ? "-" : ""}${centsToInput(Math.abs(conta.opening_balance_cents))}`
              : ""
          }
        />
        <FormField
          id={`${prefixo}-saldo-em`}
          label="Saldo em"
          name="openingOn"
          type="date"
          required
          defaultValue={conta?.opening_on ?? hoje}
          hint="Os movimentos a partir deste dia somam no saldo."
        />
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          name="isDefault"
          defaultChecked={conta ? conta.is_default : primeira}
          disabled={Boolean(conta?.archived_at)}
          className="size-5 accent-brand"
        />
        Conta padrão: recebe os pagamentos marcados sem outra conta
      </label>
      <SubmitButton className="w-full sm:w-auto">{conta ? "Salvar conta" : "Cadastrar conta"}</SubmitButton>
    </ActionForm>
  );
}

function ContaItem({ conta, hoje }: { conta: Conta; hoje: string }) {
  const detalhe = [
    TIPO_DE_CONTA[conta.kind].rotulo,
    conta.bank,
    conta.opening_balance_cents
      ? `saldo de ${formatarSaldo(conta.opening_balance_cents)} em ${rotuloDoDia(conta.opening_on)}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Disclosure
      summary={
        <span className="block min-w-0">
          <span className="flex items-center gap-2 font-semibold">
            <span className="truncate">{conta.name}</span>
            {conta.is_default && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">
                <Star aria-hidden className="size-3" /> Padrão
              </span>
            )}
          </span>
          <span className="block text-xs text-ink-muted">{detalhe}</span>
        </span>
      }
    >
      <div className="space-y-4">
        <ContaForm conta={conta} hoje={hoje} />
        <ArchiveButton id={conta.id} archived={Boolean(conta.archived_at)} action={setContaArquivada} label="conta" />
      </div>
    </Disclosure>
  );
}

export default async function ContasPage() {
  const { supabase, workspace } = await requireWorkspace();
  const hoje = todayIn(workspace.timezone);
  const contas = await carregarContas(supabase);
  const ativas = contas.filter((c) => !c.archived_at);
  const arquivadas = contas.filter((c) => c.archived_at);

  return (
    <div className="space-y-8">
      <PageHeader title="Contas e caixa" back={{ href: "/ajustes", label: "Ajustes" }} />
      <div className="space-y-2 text-sm text-ink-muted">
        <p>
          Opcional. Cadastre seus bancos, carteiras digitais e o dinheiro em caixa para saber em qual conta cada
          pagamento caiu, ver o saldo de cada uma e conferir com o extrato do banco.
        </p>
        <p>
          Dica: em{" "}
          <Link href="/ajustes/canais" className="font-medium text-brand underline-offset-4 hover:underline">
            Canais
          </Link>{" "}
          você escolhe em qual conta o repasse de cada plataforma ou plano costuma cair.
        </p>
      </div>

      <section aria-label="Contas ativas" className="space-y-3">
        <ul className="space-y-3">
          {ativas.map((conta) => (
            <li key={conta.id}>
              <ContaItem conta={conta} hoje={hoje} />
            </li>
          ))}
        </ul>
        <Disclosure
          defaultOpen={ativas.length === 0}
          summary={
            <span className="flex items-center gap-2 font-semibold text-brand">
              <Plus aria-hidden className="size-5" /> Nova conta
            </span>
          }
        >
          <ContaForm hoje={hoje} primeira={ativas.length === 0} />
        </Disclosure>
      </section>

      {arquivadas.length > 0 && (
        <section aria-labelledby="contas-arquivadas" className="space-y-3">
          <h2 id="contas-arquivadas" className="text-sm font-semibold text-ink-muted">
            Arquivadas
          </h2>
          <ul className="space-y-3">
            {arquivadas.map((conta) => (
              <li key={conta.id}>
                <ContaItem conta={conta} hoje={hoje} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
