"use client";

import { Check, CircleDollarSign, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/ui/button";
import { cn } from "@/ui/cn";

import type { ContaParaPagar } from "./sugestao";

function Confirmar() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full">
      <Check aria-hidden className="size-4" />
      {pending ? "Salvando…" : "Confirmar pagamento"}
    </Button>
  );
}

/**
 * "Pago" com escolha da conta na mesma tela: o toque abre uma folha (embaixo no celular,
 * no centro no computador) com as contas e a sugerida já marcada. Confirmar é um toque.
 */
export function PagarComConta({
  action,
  campos,
  contas,
  sugerida,
  descricao,
  rotulo = "Pago",
  rotuloAcessivel = "Marcar como pago",
  className,
}: {
  action: (formData: FormData) => Promise<void>;
  /** Campos escondidos do formulário (id etc.). `paid=true` já vai junto. */
  campos: Record<string, string>;
  contas: readonly ContaParaPagar[];
  sugerida: string | null;
  /** Linha de contexto na folha, ex.: "Ana · R$ 220,00". */
  descricao?: string;
  rotulo?: string;
  rotuloAcessivel?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const [escolhida, setEscolhida] = useState(sugerida ?? contas[0]?.id ?? "");

  function abrir() {
    setEscolhida(sugerida ?? contas[0]?.id ?? "");
    ref.current?.showModal();
  }

  return (
    <>
      <button type="button" onClick={abrir} aria-haspopup="dialog" aria-label={rotuloAcessivel} className={className}>
        <CircleDollarSign aria-hidden className="size-4" />
        {rotulo}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titulo}
        // Toque fora da folha fecha (o alvo é o próprio <dialog>, que cobre o fundo).
        onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
        className={cn(
          "mx-0 mt-auto mb-0 w-full max-w-none rounded-t-[1.75rem] border border-hairline bg-surface p-0 text-ink shadow-float",
          "backdrop:bg-ink/35 backdrop:backdrop-blur-[2px]",
          "sm:m-auto sm:max-w-sm sm:rounded-card",
          "open:motion-safe:animate-surgir",
        )}
      >
        <form
          action={action}
          onSubmit={() => setTimeout(() => ref.current?.close(), 0)}
          className="space-y-4 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pt-5"
        >
          {Object.entries(campos).map(([nome, valor]) => (
            <input key={nome} type="hidden" name={nome} value={valor} />
          ))}
          <input type="hidden" name="paid" value="true" />
          <div aria-hidden className="mx-auto h-1.5 w-10 rounded-full bg-line sm:hidden" />
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 id={titulo} className="text-lg font-bold">
                Em qual conta caiu?
              </h2>
              {descricao && <p className="truncate text-sm text-ink-muted">{descricao}</p>}
            </div>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Fechar sem marcar como pago"
              className="-mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:text-ink"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>

          <fieldset>
            <legend className="sr-only">Conta</legend>
            <div className="space-y-2">
              {contas.map((c) => {
                const ativa = escolhida === c.id;
                return (
                  <label
                    key={c.id}
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-4 text-sm font-semibold transition-colors",
                      ativa
                        ? "bg-brand-soft text-brand-strong ring-1 ring-brand/30 ring-inset"
                        : "bg-surface-sunken text-ink hover:text-brand",
                    )}
                  >
                    <input
                      type="radio"
                      name="accountId"
                      value={c.id}
                      checked={ativa}
                      onChange={() => setEscolhida(c.id)}
                      className="size-5 accent-brand"
                    />
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    {c.is_default && <span className="text-xs font-medium text-ink-muted">padrão</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <Confirmar />
        </form>
      </dialog>
    </>
  );
}
