import { LogOut, Settings } from "lucide-react";
import Link from "next/link";

import { signOut } from "@/modules/auth/actions";

import { CalmIllustration } from "../brand/calm-illustration";
import { Logo } from "../brand/logo";
import { SoftBackdrop } from "../brand/soft-backdrop";
import { Toaster } from "../toast";
import { BottomNav, SideNav } from "./nav";

export function AppShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  const initial = userName.trim().charAt(0).toUpperCase() || "S";
  return (
    <div className="relative isolate min-h-dvh">
      <SoftBackdrop />

      <aside className="fixed inset-y-4 left-4 z-50 hidden w-64 flex-col justify-between rounded-[2rem] border border-hairline bg-surface/75 p-5 shadow-float backdrop-blur-md lg:flex">
        <div className="space-y-8">
          <div className="px-2 pt-1">
            <Logo />
          </div>
          <SideNav />
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-3xl bg-surface-sunken/80 p-3">
            <CalmIllustration lazy sizes="56px" className="w-14 shrink-0" />
            <p className="text-xs leading-snug text-ink-muted">Respire fundo. Um atendimento de cada vez.</p>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              className="group flex min-h-11 w-full items-center gap-3 rounded-2xl px-4 text-sm text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
            >
              <LogOut aria-hidden className="size-5 transition-transform group-hover:translate-x-0.5" />
              Sair
            </button>
          </form>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-hairline bg-canvas/80 px-5 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:px-8 lg:border-transparent lg:bg-transparent lg:backdrop-blur-none">
          <div className="lg:hidden">
            <Logo subtitle={false} />
          </div>
          {/* Avatar leva aos Ajustes (no celular, Ajustes não está na barra inferior). */}
          <Link
            href="/ajustes"
            aria-label="Ajustes e conta"
            className="group ml-auto flex min-h-11 items-center gap-2 rounded-full py-1 pr-1 pl-3 text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
          >
            <span className="hidden text-sm sm:inline">{userName}</span>
            <Settings aria-hidden className="size-[18px] sm:hidden" />
            <span
              aria-hidden
              className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-peach to-blush text-sm font-bold text-brand-strong ring-2 ring-surface"
            >
              {initial}
            </span>
          </Link>
        </header>
        <main className="mx-auto w-full max-w-6xl px-5 pt-5 pb-36 sm:px-8 lg:pb-12">{children}</main>
      </div>

      <BottomNav />
      <Toaster />
    </div>
  );
}
