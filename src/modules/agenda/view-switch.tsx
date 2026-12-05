"use client";

import { CalendarDays, CalendarRange } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { cn } from "@/ui/cn";

export type AgendaView = "semana" | "mes";

export const VIEW_COOKIE = "agenda_ver";

/**
 * Alterna entre a semana (lista do dia) e o mês (calendário). A escolha fica
 * lembrada neste aparelho: voltar à Agenda, marcar uma consulta etc. reabre
 * na mesma visão. O cookie guarda só "semana" ou "mes".
 */
export function ViewSwitch({ view, day }: { view: AgendaView; day: string }) {
  useEffect(() => {
    document.cookie = `${VIEW_COOKIE}=${view}; path=/; max-age=31536000; samesite=lax`;
  }, [view]);

  const items = [
    { value: "semana", label: "Semana", Icon: CalendarRange },
    { value: "mes", label: "Mês", Icon: CalendarDays },
  ] as const;

  return (
    <nav
      aria-label="Visão da agenda"
      className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-sunken p-1 ring-1 ring-hairline ring-inset"
    >
      {items.map(({ value, label, Icon }) => (
        <Link
          key={value}
          href={`/agenda?ver=${value}&dia=${day}`}
          aria-current={view === value ? "page" : undefined}
          replace
          className={cn(
            "flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all",
            view === value ? "bg-surface-raised text-brand shadow-raised-sm" : "text-ink-muted hover:text-ink",
          )}
        >
          <Icon aria-hidden className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
