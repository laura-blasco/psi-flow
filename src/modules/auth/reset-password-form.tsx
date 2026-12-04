"use client";

import { useActionState } from "react";

import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { PasswordField } from "@/ui/password-field";

import { updatePassword } from "./recovery-actions";
import { PASSWORD_MIN_LENGTH, type FormState } from "./schemas";

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePassword, {});

  return (
    <Card>
      <form action={action} className="space-y-5" noValidate>
        <header className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Crie uma senha nova</h1>
          <p className="text-sm text-ink-muted">Depois de salvar, é só entrar de novo com ela.</p>
        </header>
        {state.error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
            {state.error}
          </p>
        )}
        <PasswordField
          label="Nova senha"
          name="password"
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN_LENGTH}
          hint={`Mínimo de ${PASSWORD_MIN_LENGTH} caracteres, com maiúscula, minúscula e número.`}
          error={state.fieldErrors?.password}
        />
        <PasswordField
          label="Repita a nova senha"
          name="confirmPassword"
          autoComplete="new-password"
          required
          error={state.fieldErrors?.confirmPassword}
        />
        <Button type="submit" className="min-h-12 w-full text-base" disabled={pending}>
          {pending ? "Salvando…" : "Salvar senha nova"}
        </Button>
      </form>
    </Card>
  );
}
