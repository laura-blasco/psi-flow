import { LogOut } from "lucide-react";

import { signOut } from "@/modules/auth/actions";

import { Logo } from "../brand/logo";
import { BottomNav, SideNav } from "./nav";

export function AppShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  const initial = userName.trim().charAt(0).toUpperCase() || "S";
  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-72 flex-col justify-between bg-surface p-6 shadow-[6px_0_16px_rgb(120_96_102/0.08)] lg:flex">
        <div className="space-y-8">
          <div className="px-2">
            <Logo />
          </div>
          <SideNav />
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-4 text-sm text-ink-muted hover:text-ink"
          >
            <LogOut aria-hidden className="size-5" />
            Sair
          </button>
        </form>
      </aside>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between bg-surface/90 px-5 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:px-8">
          <div className="lg:hidden">
            <Logo subtitle={false} />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-ink-muted sm:inline">{userName}</span>
            <span
              aria-hidden
              className="flex size-9 items-center justify-center rounded-full bg-brand text-sm font-bold text-on-brand"
            >
              {initial}
            </span>
            <form action={signOut} className="lg:hidden">
              <button
                type="submit"
                aria-label="Sair"
                className="flex size-11 items-center justify-center text-ink-muted"
              >
                <LogOut aria-hidden className="size-5" />
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-5 pt-4 pb-28 sm:px-8 lg:pb-12">{children}</main>
      </div>

      <BottomNav />
    </div>
  );
}
