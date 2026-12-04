"use client";

import { Button } from "@/ui/button";

/** Erros inesperados: mensagem amigável, sem detalhes técnicos para a usuária. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="text-2xl font-bold tracking-tight">Algo deu errado.</h1>
      <p className="text-sm text-ink-muted">Seus dados estão seguros. Tente de novo em instantes.</p>
      <Button onClick={reset}>Tentar novamente</Button>
    </main>
  );
}
