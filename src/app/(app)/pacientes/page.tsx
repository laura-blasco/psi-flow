import type { Metadata } from "next";

import { ComingSoon } from "@/ui/shell/coming-soon";

export const metadata: Metadata = { title: "Pacientes" };

export default function Page() {
  return (
    <ComingSoon
      title="Pacientes"
      stage="Chega na Etapa 1"
      description="Perfil de cada paciente: contato, endereço, links de documentos e comentários."
    />
  );
}
