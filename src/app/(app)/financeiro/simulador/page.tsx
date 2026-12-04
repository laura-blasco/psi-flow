import type { Metadata } from "next";

import { SimuladorForm } from "@/modules/precificacao/simulador-form";

export const metadata: Metadata = { title: "Simulador de hora clínica" };

export default function Page() {
  return <SimuladorForm />;
}
