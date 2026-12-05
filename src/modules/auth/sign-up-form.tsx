"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { Field } from "@/ui/field";
import { PasswordField } from "@/ui/password-field";

import { signUp } from "./actions";
import { PASSWORD_MIN_LENGTH, type FormState } from "./schemas";

export function SignUpForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, {});

  return (
    <Card>
      <form action={action} className="space-y-5" noValidate>
        <h1 className="text-xl font-bold tracking-tight">Criar conta</h1>
        {state.error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
            {state.error}
          </p>
        )}
        <Field
          label="Seu nome"
          name="fullName"
          autoComplete="name"
          required
          defaultValue={state.values?.fullName}
          error={state.fieldErrors?.fullName}
        />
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
        <PasswordField
          label="Senha"
          name="password"
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN_LENGTH}
          hint={`Mínimo de ${PASSWORD_MIN_LENGTH} caracteres, com maiúscula, minúscula e número.`}
          error={state.fieldErrors?.password}
        />
        <div className="space-y-1.5">
          <label className="flex min-h-11 items-start gap-3 text-sm">
            <input type="checkbox" name="acceptTerms" className="mt-0.5 size-5 shrink-0 accent-brand" />
            <span>
              Li e aceito os{" "}
              <Link href="/termos" target="_blank" className="font-semibold text-brand underline underline-offset-4">
                termos de uso
              </Link>{" "}
              e a{" "}
              <Link
                href="/privacidade"
                target="_blank"
                className="font-semibold text-brand underline underline-offset-4"
              >
                política de privacidade
              </Link>
              . Entendo que os dados dos meus pacientes ficam armazenados no Brasil e protegidos conforme a LGPD.
            </span>
          </label>
          {state.fieldErrors?.acceptTerms && (
            <p className="text-xs font-medium text-danger">{state.fieldErrors.acceptTerms}</p>
          )}
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Criando conta…" : "Criar conta"}
        </Button>
        <p className="text-center text-sm text-ink-muted">
          Já tem conta?{" "}
          <Link
            href="/entrar"
            className="-my-3 inline-block py-3 font-semibold text-brand underline-offset-4 hover:underline"
          >
            Entrar
          </Link>
        </p>
      </form>
    </Card>
  );
}
