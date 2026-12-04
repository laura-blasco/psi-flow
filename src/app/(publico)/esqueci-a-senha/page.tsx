import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/modules/auth/forgot-password-form";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function EsqueciASenhaPage() {
  return <ForgotPasswordForm />;
}
