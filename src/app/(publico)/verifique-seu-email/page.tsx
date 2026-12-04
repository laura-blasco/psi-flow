import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";

import { Card } from "@/ui/card";

export const metadata: Metadata = { title: "Confirme seu e-mail" };

export default function VerifiqueSeuEmailPage() {
  return (
    <Card className="space-y-4 text-center">
      <MailCheck aria-hidden className="mx-auto size-10 text-brand" />
      <h1 className="text-xl font-bold tracking-tight">Confirme seu e-mail</h1>
      <p className="text-sm text-ink-muted">
        Se o endereço estiver correto, você vai receber um link para ativar sua conta. Confira também a caixa de spam.
      </p>
      <Link href="/entrar" className="inline-block min-h-11 py-3 text-sm font-semibold text-brand">
        Voltar para o login
      </Link>
    </Card>
  );
}
