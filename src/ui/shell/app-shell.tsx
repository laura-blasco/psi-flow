import { LogOut } from "lucide-react";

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

      <aside className="fixed inset-y-4 left-4 z-50 hidden w-64 flex-col justify-between rounded-[2rem] border border-white/60 bg-white/40 p-5 shadow-[0_24px_60px_-24px_rgb(122_31_61/0.25)] backdrop-blur-md lg:flex">
        <div className="space-y-8">
          <div className="px-2 pt-1">
            <Logo />
          </div>
          <SideNav />
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-3xl bg-surface/70 p-3 shadow-raised-sm">
            <CalmIllustration lazy sizes="56px" className="w-14 shrink-0" />
            <p className="text-xs leading-snug text-ink-muted">Respire fundo. Um atendimento de cada vez.</p>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              className="group flex min-h-11 w-full items-center gap-3 rounded-2xl px-4 text-sm text-ink-muted transition-colors hover:bg-white/50 hover:text-ink"
            >
              <LogOut aria-hidden className="size-5 transition-transform group-hover:translate-x-0.5" />
              Sair
            </button>
          </form>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between bg-gradient-to-b from-[#fae8df]/90 to-[#fae8df]/60 px-5 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:px-8 lg:bg-none lg:backdrop-blur-none">
          <div className="lg:hidden">
            <Logo subtitle={false} />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-ink-muted sm:inline">{userName}</span>
            <span
              aria-hidden
              className="flex size-10 items-center justify-center rounded-full bg-gradient-to-br from-peach to-blush text-sm font-bold text-brand-strong shadow-raised-sm ring-2 ring-white/80"
            >
              {initial}
            </span>
            <form action={signOut} className="lg:hidden">
              <button
                type="submit"
                aria-label="Sair"
                className="flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/50 hover:text-ink"
              >
                <LogOut aria-hidden className="size-5" />
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-5 pt-4 pb-32 sm:px-8 lg:pb-12">{children}</main>
      </div>

      <BottomNav />
      <Toaster />
    </div>
  );
}
