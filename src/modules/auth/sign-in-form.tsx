"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { Field } from "@/ui/field";
import { PasswordField } from "@/ui/password-field";

import { signIn } from "./actions";
import type { FormState } from "./schemas";

export function SignInForm({ voltar, notice }: { voltar?: string; notice?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});

  return (
    <Card>
      <form action={action} className="space-y-5" noValidate>
        <header className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Que bom te ver de novo</h1>
          <p className="text-sm text-ink-muted">Entre para cuidar da sua agenda e das suas finanças.</p>
        </header>
        {notice && <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-strong">{notice}</p>}
        {state.error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
            {state.error}
          </p>
        )}
        <input type="hidden" name="voltar" value={voltar ?? ""} />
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
          autoComplete="current-password"
          required
          error={state.fieldErrors?.password}
        />
        <div className="-mt-3 flex justify-end">
          <Link
            href="/esqueci-a-senha"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline-offset-4 hover:underline"
          >
            Esqueceu a senha?
          </Link>
        </div>
        <Button type="submit" className="min-h-12 w-full text-base" disabled={pending}>
          {pending ? "Entrando…" : "Entrar"}
        </Button>
        <p className="text-center text-sm text-ink-muted">
          Ainda não tem conta?{" "}
          <Link
            href="/criar-conta"
            className="-my-3 inline-block py-3 font-semibold text-brand underline-offset-4 hover:underline"
          >
            Criar conta
          </Link>
        </p>
      </form>
    </Card>
  );
}
