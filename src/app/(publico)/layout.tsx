import type { Viewport } from "next";

import { CalmIllustration } from "@/ui/brand/calm-illustration";
import { Logo } from "@/ui/brand/logo";

export const viewport: Viewport = { themeColor: "#fae8df" };

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="tema-acolhedor relative isolate min-h-dvh overflow-hidden">
      {/* Manchas de luz suaves ao fundo. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-28 -left-24 size-96 rounded-full bg-[#f7c9b1]/50 blur-3xl" />
        <div className="absolute -right-28 -bottom-28 size-96 rounded-full bg-[#e9b8c6]/40 blur-3xl" />
      </div>

      <div className="mx-auto flex min-h-dvh w-full max-w-5xl items-center px-5 py-8 sm:py-10 lg:px-8">
        <div className="mx-auto grid w-full max-w-md gap-6 lg:max-w-none lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-8 lg:rounded-[2rem] lg:border lg:border-white/60 lg:bg-white/35 lg:p-12 lg:shadow-[0_24px_60px_-20px_rgb(122_31_61/0.25)] lg:backdrop-blur-md">
          <Logo />

          <div className="flex flex-col items-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:justify-center lg:gap-4">
            <CalmIllustration sizes="(min-width: 1024px) 420px, 176px" className="max-w-44 lg:max-w-[26rem]" />
            <p className="hidden max-w-sm text-center text-base text-pretty text-ink-muted lg:block">
              Respire fundo. Sua agenda, seus pacientes e suas finanças em sintonia, um atendimento de cada vez.
            </p>
          </div>

          <div className="lg:col-start-1 lg:row-start-2">{children}</div>
        </div>
      </div>
    </main>
  );
}
