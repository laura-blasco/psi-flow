import type { Metadata } from "next";
import { CalendarPlus, UserPlus, Building2 } from "lucide-react";
import Link from "next/link";

import { requireUser } from "@/lib/auth/current-user";
import { Card } from "@/ui/card";

export const metadata: Metadata = { title: "Painel" };

const FIRST_STEPS = [
  {
    href: "/ajustes/consultorios",
    icon: Building2,
    title: "Cadastre seu consultório",
    text: "Onde você atende e quanto custa manter cada espaço.",
  },
  {
    href: "/pacientes",
    icon: UserPlus,
    title: "Adicione pacientes",
    text: "Só o nome já basta. O resto você completa quando quiser.",
  },
  {
    href: "/agenda",
    icon: CalendarPlus,
    title: "Marque a primeira consulta",
    text: "Avulsa ou vinculada a um paciente, em poucos toques.",
  },
];

export default async function PainelPage() {
  const user = await requireUser();
  const firstName = user.name.split(" ")[0];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <p className="text-xs font-semibold tracking-wider text-brand uppercase">Painel do dia</p>
        <h1 className="text-2xl font-bold tracking-tight">Olá, {firstName}</h1>
      </div>

      <section aria-labelledby="primeiros-passos" className="space-y-4">
        <h2 id="primeiros-passos" className="text-sm font-semibold text-ink-muted">
          Primeiros passos
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {FIRST_STEPS.map(({ href, icon: Icon, title, text }) => (
            <li key={title}>
              <Link href={href} className="block h-full rounded-card">
                <Card className="flex h-full items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface text-brand shadow-raised-sm">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="space-y-1">
                    <span className="block font-semibold">{title}</span>
                    <span className="block text-sm text-ink-muted">{text}</span>
                  </span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
