import type { Metadata } from "next";

import { ComingSoon } from "@/ui/shell/coming-soon";

export const metadata: Metadata = { title: "Agenda" };

export default function Page() {
  return (
    <ComingSoon
      title="Agenda"
      stage="Chega na Etapa 2"
      description="Agenda semanal com marcação rápida, consultas avulsas ou por paciente e envio ao Google Agenda."
    />
  );
}
