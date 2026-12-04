import type { Metadata } from "next";

import { SignUpForm } from "@/modules/auth/sign-up-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function CriarContaPage() {
  return <SignUpForm />;
}
