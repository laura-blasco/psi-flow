import type { Metadata } from "next";

import { safeRedirectPath } from "@/modules/auth/schemas";
import { SignInForm } from "@/modules/auth/sign-in-form";

export const metadata: Metadata = { title: "Entrar" };

const NOTICES: Record<string, string> = {
  confirmado: "E-mail confirmado. Agora é só entrar.",
  "link-invalido": "Esse link expirou ou já foi usado. Entre ou crie a conta novamente.",
};

export default async function EntrarPage({ searchParams }: PageProps<"/entrar">) {
  const params = await searchParams;
  const voltar = typeof params.voltar === "string" ? safeRedirectPath(params.voltar) : undefined;
  const notice = typeof params.aviso === "string" ? NOTICES[params.aviso] : undefined;
  return <SignInForm voltar={voltar} notice={notice} />;
}
