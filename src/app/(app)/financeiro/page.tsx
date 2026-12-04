import type { Metadata } from "next";

import { ComingSoon } from "@/ui/shell/coming-soon";

export const metadata: Metadata = { title: "Financeiro" };

export default function Page() {
  return (
    <ComingSoon
      title="Financeiro"
      stage="Chega na Etapa 3"
      description="Fluxo de caixa previsto e realizado, custos por consultório e calculadora de preço."
    />
  );
}
