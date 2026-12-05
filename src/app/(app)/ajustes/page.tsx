import { Building2, CalendarSync, ChevronRight, HandCoins, Landmark, LogOut, Stethoscope } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { calendarEnv } from "@/lib/env-server";
import { formatBRL } from "@/lib/format/money";
import { signOut } from "@/modules/auth/actions";
import { totalMonthlyCents } from "@/modules/consultorios/costs";
import { completudePerfil, iniciais } from "@/modules/perfil/completude";
import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Ajustes" };

export default async function AjustesPage() {
  const { user, workspace, supabase } = await requireWorkspace();
  const [offices, costs, services, channels, accounts, calendar, perfil] = await Promise.all([
    supabase.from("offices").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("costs").select("amount_cents, recurrence").is("archived_at", null),
    supabase.from("services").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("channels").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("accounts").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase
      .from("calendar_connections")
      .select("status")
      .eq("user_id", user.id)
      .eq("provider", "google")
      .maybeSingle(),
    supabase
      .from("professional_profiles")
      .select("professional_title, council_registration, specialties, approach, bio, phone, contact_email, pix_key")
      .eq("workspace_id", workspace.id)
      .maybeSingle(),
  ]);

  const completude = completudePerfil(perfil.data);
  const subtituloPerfil = perfil.data?.council_registration ?? perfil.data?.professional_title ?? null;

  const monthly = totalMonthlyCents(costs.data ?? []);
  const items = [
    {
      href: "/ajustes/consultorios",
      icon: Building2,
      title: "Consultórios e custos",
      detail: `${offices.count ?? 0} consultório(s) · ${formatBRL(monthly)} por mês`,
    },
    {
      href: "/ajustes/servicos",
      icon: Stethoscope,
      title: "Serviços",
      detail: `${services.count ?? 0} serviço(s) com valor`,
    },
    {
      href: "/ajustes/canais",
      icon: HandCoins,
      title: "Canais de atendimento",
      detail: `${channels.count ?? 0} canal(is): particular, plataformas e planos`,
    },
    {
      href: "/ajustes/contas",
      icon: Landmark,
      title: "Contas e caixa",
      detail: accounts.count
        ? `${accounts.count} conta(s): bancos, carteiras e dinheiro`
        : "Opcional: bancos, carteiras e dinheiro em caixa",
    },
    {
      href: "/ajustes/agenda-google",
      icon: CalendarSync,
      title: "Google Agenda",
      detail: !calendarEnv().ok
        ? "Em breve"
        : !calendar.data
          ? "Não conectado"
          : calendar.data.status === "active"
            ? "Conectado"
            : "Precisa reconectar",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Ajustes" eyebrow="Cadastros" />
      <ul className="space-y-3">
        {items.map(({ href, icon: Icon, title, detail }) => (
          <li key={href}>
            <Link href={href} className="block rounded-card focus-visible:outline-offset-4">
              <Card className="flex items-center gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-ink-muted">{detail}</span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
              </Card>
            </Link>
          </li>
        ))}
      </ul>

      {/* No celular, Ajustes abre pelo avatar do topo; perfil e sair da conta ficam aqui. */}
      <section aria-labelledby="titulo-conta" className="space-y-3">
        <h2 id="titulo-conta" className="text-base font-bold">
          Sua conta
        </h2>
        <Link href="/ajustes/perfil" className="block rounded-card focus-visible:outline-offset-4">
          <Card className="flex items-center gap-4">
            <span
              aria-hidden
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-peach to-blush text-sm font-bold text-brand-strong"
            >
              {iniciais(user.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{user.name}</span>
              <span className="block truncate text-sm text-ink-muted">
                {completude.proximaDica
                  ? `Seu perfil · ${completude.feitos} de ${completude.total} preenchidos`
                  : (subtituloPerfil ?? "Seu perfil profissional")}
              </span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
          </Card>
        </Link>
        <Card className="flex flex-wrap items-center gap-4">
          <span className="min-w-0 flex-1 basis-48">
            <span className="block text-sm text-ink-muted">Conectada como</span>
            {user.email && <span className="block truncate font-medium">{user.email}</span>}
          </span>
          <form action={signOut} className="w-full sm:w-auto">
            <Button type="submit" variant="soft" className="w-full">
              <LogOut aria-hidden className="size-4" />
              Sair da conta
            </Button>
          </form>
        </Card>
      </section>
    </div>
  );
}
