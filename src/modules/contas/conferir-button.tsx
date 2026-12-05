"use client";

import { Check, Circle } from "lucide-react";
import { useFormStatus } from "react-dom";

import { cn } from "@/ui/cn";

import { setConferido } from "./actions";
import type { OrigemDoMovimento } from "./saldos";

function Botao({ conferido }: { conferido: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-pressed={conferido}
      aria-label={conferido ? "Conferido. Tocar para desfazer" : "Marcar como conferido no extrato"}
      className={cn(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-all disabled:opacity-60",
        conferido
          ? "bg-positive-soft text-positive ring-1 ring-positive/30 ring-inset"
          : "bg-surface-raised text-ink-muted ring-1 ring-line ring-inset hover:text-brand hover:ring-brand/30",
      )}
    >
      {conferido ? <Check aria-hidden className="size-4" /> : <Circle aria-hidden className="size-4" />}
      <span className="hidden sm:inline">{conferido ? "Conferido" : "Conferir"}</span>
    </button>
  );
}

/** Um toque: marca (ou desmarca) o movimento como conferido no extrato do banco. */
export function ConferirButton({
  origem,
  id,
  conferido,
}: {
  origem: OrigemDoMovimento;
  id: string;
  conferido: boolean;
}) {
  return (
    <form action={setConferido}>
      <input type="hidden" name="origem" value={origem} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="conferido" value={conferido ? "false" : "true"} />
      <Botao conferido={conferido} />
    </form>
  );
}
