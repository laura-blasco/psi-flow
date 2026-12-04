import type { Metadata } from "next";

import { ComingSoon } from "@/ui/shell/coming-soon";

export const metadata: Metadata = { title: "Ajustes" };

export default function Page() {
  return (
    <ComingSoon
      title="Ajustes"
      stage="Chega na Etapa 1"
      description="Consultórios, serviços com valores e canais de atendimento (particular, plataformas e planos)."
    />
  );
}
