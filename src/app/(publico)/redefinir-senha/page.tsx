import type { Metadata } from "next";

import { requireUser } from "@/lib/auth/current-user";
import { ResetPasswordForm } from "@/modules/auth/reset-password-form";

export const metadata: Metadata = { title: "Nova senha" };

/** Chega aqui pelo link de recuperação, já com sessão; o proxy barra quem não tem. */
export default async function RedefinirSenhaPage() {
  await requireUser();
  return <ResetPasswordForm />;
}
