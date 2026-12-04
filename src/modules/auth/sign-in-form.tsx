"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { Field } from "@/ui/field";

import { signIn } from "./actions";
import type { FormState } from "./schemas";

export function SignInForm({ voltar, notice }: { voltar?: string; notice?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});

  return (
    <Card>
      <form action={action} className="space-y-5" noValidate>
        <h1 className="text-xl font-bold tracking-tight">Entrar</h1>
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
        <Field
          label="Senha"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={state.fieldErrors?.password}
        />
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Entrando…" : "Entrar"}
        </Button>
        <p className="text-center text-sm text-ink-muted">
          Ainda não tem conta?{" "}
          <Link href="/criar-conta" className="font-semibold text-brand underline-offset-4 hover:underline">
            Criar conta
          </Link>
        </p>
      </form>
    </Card>
  );
}
