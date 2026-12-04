import { Building2, CalendarSync, ChevronRight, HandCoins, Stethoscope } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireWorkspace } from "@/lib/auth/current-workspace";
import { calendarEnv } from "@/lib/env-server";
import { formatBRL } from "@/lib/format/money";
import { totalMonthlyCents } from "@/modules/consultorios/costs";
import { Card } from "@/ui/card";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "Ajustes" };

export default async function AjustesPage() {
  const { user, supabase } = await requireWorkspace();
  const [offices, costs, services, channels, calendar] = await Promise.all([
    supabase.from("offices").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("costs").select("amount_cents, recurrence").is("archived_at", null),
    supabase.from("services").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase.from("channels").select("id", { count: "exact", head: true }).is("archived_at", null),
    supabase
      .from("calendar_connections")
      .select("status")
      .eq("user_id", user.id)
      .eq("provider", "google")
      .maybeSingle(),
  ]);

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
              <Card className="flex items-center gap-4 transition-shadow hover:shadow-raised-sm">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface text-brand shadow-raised-sm">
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
    </div>
  );
}
