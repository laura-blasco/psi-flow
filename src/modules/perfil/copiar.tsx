"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { cn } from "@/ui/cn";
import { showToast } from "@/ui/toast";

/** Copia um texto (chave PIX, contato) com um toque e confirma na tela. */
export function BotaoCopiar({
  texto,
  acao,
  aviso,
  className,
}: {
  texto: string;
  /** Texto do botão, ex.: "Copiar chave PIX". */
  acao: string;
  /** Aviso depois de copiar, ex.: "Chave PIX copiada." */
  aviso: string;
  className?: string;
}) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      showToast(aviso);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      showToast("Não deu para copiar. Toque e segure no texto para copiar.");
    }
  }

  return (
    <button
      type="button"
      onClick={copiar}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-hairline bg-surface px-4 text-sm font-semibold text-brand shadow-raised-sm transition-all hover:-translate-y-0.5 hover:bg-surface-raised active:translate-y-0",
        className,
      )}
    >
      {copiado ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
      {copiado ? "Copiado" : acao}
    </button>
  );
}
