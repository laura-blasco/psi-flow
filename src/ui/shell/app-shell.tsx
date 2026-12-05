import { LogOut, Settings } from "lucide-react";
import Link from "next/link";

import { signOut } from "@/modules/auth/actions";

import { Logo } from "../brand/logo";
import { Toaster } from "../toast";
import { BottomNav, SideNav } from "./nav";

export function AppShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  const initial = userName.trim().charAt(0).toUpperCase() || "S";
  return (
    <div className="relative isolate min-h-dvh">
      {/* Barra lateral ancorada à esquerda (computador). A pessoa fica no rodapé,
          acima de Sair, para nada flutuar sobre o conteúdo que rola. */}
      <aside className="fixed inset-y-0 left-0 z-50 hidden h-screen w-60 flex-col justify-between border-r border-hairline bg-surface px-3 py-5 lg:flex">
        <div className="space-y-6">
          <div className="px-3">
            <Logo />
          </div>
          <SideNav />
        </div>
        <div className="space-y-1 border-t border-hairline pt-3">
          <Link
            href="/ajustes"
            aria-label={`${userName}: ajustes e conta`}
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink transition-colors hover:bg-surface-sunken"
          >
            <Avatar initial={initial} />
            <span className="min-w-0 truncate font-medium">{userName}</span>
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
            >
              <LogOut aria-hidden className="size-[18px]" />
              Sair
            </button>
          </form>
        </div>
      </aside>

      <div className="lg:pl-60">
        {/* Topo só no celular: no computador a pessoa e o Sair estão na barra lateral. */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-hairline bg-surface px-5 pt-[env(safe-area-inset-top)] sm:px-8 lg:hidden">
          <Logo subtitle={false} />
          {/* Avatar leva aos Ajustes (no celular, Ajustes não está na barra inferior). */}
          <Link
            href="/ajustes"
            aria-label="Ajustes e conta"
            className="flex min-h-11 items-center gap-2 rounded-full py-1 pr-1 pl-3 text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
          >
            <span className="hidden text-sm sm:inline">{userName}</span>
            <Settings aria-hidden className="size-[18px] sm:hidden" />
            <Avatar initial={initial} />
          </Link>
        </header>
        <main className="mx-auto w-full max-w-5xl px-5 pt-5 pb-36 sm:px-8 lg:pt-10 lg:pb-12">{children}</main>
      </div>

      <BottomNav />
      <Toaster />
    </div>
  );
}

function Avatar({ initial }: { initial: string }) {
  return (
    <span
      aria-hidden
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong"
    >
      {initial}
    </span>
  );
}
