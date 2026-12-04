import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Calculator } from "lucide-react";

import { Card } from "@/ui/card";

export const metadata: Metadata = { title: "Financeiro" };

export default function Page() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Financeiro</h1>

      <Link href="/financeiro/simulador" className="block rounded-card">
        <Card className="flex items-center gap-4 transition-shadow hover:shadow-raised-sm">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-on-brand">
            <Calculator aria-hidden className="size-5" />
          </span>
          <span className="flex-1 space-y-1">
            <span className="block font-semibold">Simulador de hora clínica</span>
            <span className="block text-sm text-ink-muted">
              Quanto cobrar por sessão e quantos atendimentos cabem na sua agenda.
            </span>
          </span>
          <ChevronRight aria-hidden className="size-5 text-ink-muted" />
        </Card>
      </Link>

      <Card className="space-y-2">
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">Chega na Etapa 3</p>
        <p className="text-sm text-ink-muted">Fluxo de caixa previsto e realizado e custos por consultório.</p>
      </Card>
    </div>
  );
}
