"use client";

import { ArrowDownLeft, ArrowUpRight, ChevronDown, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { centsToInput } from "@/lib/format/money";
import { cn } from "@/ui/cn";
import { ActionForm, FormField, FormSelect, SubmitButton, useFormCtx } from "@/ui/form/action-form";
import { Segmented } from "@/ui/segmented";

import type { LancamentoDaLista } from "./dados";
import { deleteLancamento, saveLancamento } from "./lancamento-actions";
import { CATEGORIAS, type Direcao } from "./lancamentos";

type Consultorio = { id: string; name: string };
type ContaOpcao = { id: string; name: string; is_default: boolean };

/** Avisa quando a ação salvou, para limpar o que o reset nativo não limpa. */
function AoSalvar({ onSalvo }: { onSalvo: () => void }) {
  const { state } = useFormCtx();
  useEffect(() => {
    if (state.savedAt) onSalvo();
    // Só reage a um novo salvamento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.savedAt]);
  return null;
}

/**
 * Lançamento rápido: tipo, valor e data já resolvem (data começa em hoje). Categoria,
 * descrição e consultório são opcionais. Sem `lancamento`, adiciona e limpa para o próximo.
 */
export function LancamentoForm({
  consultorios,
  contas = [],
  hoje,
  ontem,
  lancamento,
  direcaoInicial = "in",
  autoFocus,
}: {
  consultorios: readonly Consultorio[];
  /** Contas ativas. Sem contas, o campo nem aparece. */
  contas?: readonly ContaOpcao[];
  hoje: string;
  ontem: string;
  lancamento?: LancamentoDaLista;
  direcaoInicial?: Direcao;
  autoFocus?: boolean;
}) {
  const prefixo = lancamento ? `lanc-${lancamento.id}` : "novo-lanc";
  const [direcao, setDirecao] = useState<Direcao>(lancamento?.direction ?? direcaoInicial);
  const [categoria, setCategoria] = useState<string | null>(lancamento?.category ?? null);
  const [data, setData] = useState(lancamento?.occurred_on ?? hoje);
  const contaPadrao = contas.find((c) => c.is_default)?.id ?? "";
  // Lançamento novo começa na conta padrão; um antigo mantém a dele (mesmo arquivada).
  const contaInicial = lancamento ? (lancamento.account_id ?? "") : contaPadrao;
  const contaArquivada = Boolean(contaInicial) && !contas.some((c) => c.id === contaInicial);

  function trocarDirecao(d: Direcao) {
    setDirecao(d);
    // Categoria de entrada não serve para saída (e vice-versa), exceto as de mesmo nome.
    if (categoria && !CATEGORIAS[d].some((c) => c.value === categoria)) setCategoria(null);
  }

  const chip = (ativo: boolean) =>
    cn(
      "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition-all",
      ativo
        ? "bg-brand text-on-brand shadow-inset"
        : "bg-surface text-ink-muted ring-1 ring-hairline ring-inset hover:bg-surface-sunken hover:text-ink",
    );

  return (
    <div className="space-y-3">
      <ActionForm action={saveLancamento} resetOnSuccess={!lancamento} className="space-y-5">
        {!lancamento && <AoSalvar onSalvo={() => setCategoria(null)} />}
        {lancamento && <input type="hidden" name="id" value={lancamento.id} />}

        <Segmented<Direcao>
          legend="Tipo"
          name="direction"
          value={direcao}
          onChange={trocarDirecao}
          options={[
            { value: "in", label: "Entrada", icon: <ArrowDownLeft aria-hidden className="size-4" /> },
            { value: "out", label: "Saída", icon: <ArrowUpRight aria-hidden className="size-4" /> },
          ]}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id={`${prefixo}-valor`}
            label="Valor (R$)"
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            required
            placeholder="0,00"
            autoFocus={autoFocus}
            defaultValue={centsToInput(lancamento?.amount_cents)}
          />
          <div className="space-y-2">
            <FormField
              id={`${prefixo}-data`}
              label="Data"
              name="occurredOn"
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
            <div className="flex gap-2" role="group" aria-label="Atalhos de data">
              <button
                type="button"
                className={chip(data === hoje)}
                aria-pressed={data === hoje}
                onClick={() => setData(hoje)}
              >
                Hoje
              </button>
              <button
                type="button"
                className={chip(data === ontem)}
                aria-pressed={data === ontem}
                onClick={() => setData(ontem)}
              >
                Ontem
              </button>
            </div>
          </div>
        </div>

        {contas.length > 0 && (
          <FormSelect
            id={`${prefixo}-conta`}
            label={direcao === "in" ? "Entrou na conta" : "Saiu da conta"}
            name="accountId"
            defaultValue={contaInicial}
            options={[
              { value: "", label: "Sem conta" },
              ...contas.map((c) => ({ value: c.id, label: c.name })),
              ...(contaArquivada ? [{ value: contaInicial, label: "Conta arquivada" }] : []),
            ]}
          />
        )}
        {contas.length === 0 && lancamento?.account_id && (
          <input type="hidden" name="accountId" value={lancamento.account_id} />
        )}

        <fieldset>
          <legend className="mb-1.5 block text-sm font-semibold text-ink">
            Categoria <span className="font-normal text-ink-muted">(opcional)</span>
          </legend>
          <input type="hidden" name="category" value={categoria ?? ""} />
          <div className="flex flex-wrap gap-2">
            {CATEGORIAS[direcao].map((c) => (
              <button
                key={c.value}
                type="button"
                aria-pressed={categoria === c.value}
                onClick={() => setCategoria(categoria === c.value ? null : c.value)}
                className={chip(categoria === c.value)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>

        {/* Descrição e consultório ficam recolhidos: o lançamento rápido não precisa deles. */}
        <details
          open={Boolean(lancamento?.description || lancamento?.office_id)}
          className="group rounded-lg bg-surface-sunken/60 [&[open]]:pb-4"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-4 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
            {consultorios.length > 0 ? "Descrição e consultório" : "Descrição"}{" "}
            <span className="font-normal text-ink-muted">(opcional)</span>
            <ChevronDown aria-hidden className="ml-auto size-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid gap-4 px-4 pt-2 sm:grid-cols-2">
            <FormField
              id={`${prefixo}-descricao`}
              label="Descrição"
              name="description"
              maxLength={120}
              autoComplete="off"
              placeholder={direcao === "in" ? "Ex.: Sala para a Dra. Ana" : "Ex.: Papel e testes"}
              defaultValue={lancamento?.description ?? ""}
            />
            {consultorios.length > 0 && (
              <FormSelect
                id={`${prefixo}-consultorio`}
                label="Consultório"
                name="officeId"
                defaultValue={lancamento?.office_id ?? ""}
                options={[
                  { value: "", label: direcao === "out" ? "Nenhum (custo geral)" : "Nenhum" },
                  ...consultorios.map((o) => ({ value: o.id, label: o.name })),
                ]}
              />
            )}
          </div>
        </details>

        <SubmitButton className="w-full sm:w-auto">
          {lancamento ? "Salvar lançamento" : direcao === "in" ? "Lançar entrada" : "Lançar saída"}
        </SubmitButton>
      </ActionForm>

      {lancamento && (
        <ActionForm action={deleteLancamento} showSuccess>
          <input type="hidden" name="id" value={lancamento.id} />
          <SubmitButton variant="ghost" pendingText="Removendo…" className="px-3">
            <Trash2 aria-hidden className="size-4" />
            Remover lançamento
          </SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
