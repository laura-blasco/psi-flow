"use client";

import Link from "next/link";
import { MailCheck } from "lucide-react";
import { useActionState } from "react";

import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { Field } from "@/ui/field";

import { requestPasswordReset, type ForgotPasswordState } from "./recovery-actions";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<ForgotPasswordState, FormData>(requestPasswordReset, {});

  if (state.sent) {
    return (
      <Card className="space-y-4 text-center">
        <MailCheck aria-hidden className="mx-auto size-10 text-brand" />
        <h1 className="text-xl font-bold tracking-tight">Confira seu e-mail</h1>
        <p role="status" className="text-sm text-ink-muted">
          Se houver uma conta com esse e-mail, você vai receber um link para criar uma senha nova. Ele vale por 1 hora.
          Abra o link neste mesmo navegador e confira também a caixa de spam.
        </p>
        <Link href="/entrar" className="inline-block min-h-11 py-3 text-sm font-semibold text-brand">
          Voltar para o login
        </Link>
      </Card>
    );
  }

  return (
    <Card>
      <form action={action} className="space-y-5" noValidate>
        <header className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Esqueceu a senha?</h1>
          <p className="text-sm text-ink-muted">Acontece! Informe seu e-mail e mandamos um link para criar outra.</p>
        </header>
        {state.error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
            {state.error}
          </p>
        )}
        <Field
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.values?.email}
          error={state.fieldErrors?.email}
        />
        <Button type="submit" className="min-h-12 w-full text-base" disabled={pending}>
          {pending ? "Enviando…" : "Enviar link"}
        </Button>
        <p className="text-center text-sm text-ink-muted">
          Lembrou?{" "}
          <Link
            href="/entrar"
            className="-my-3 inline-block py-3 font-semibold text-brand underline-offset-4 hover:underline"
          >
            Voltar para o login
          </Link>
        </p>
      </form>
    </Card>
  );
}
