import Link from "next/link";

import { Logo } from "@/ui/brand/logo";
import { SoftBackdrop } from "@/ui/brand/soft-backdrop";

/** Páginas públicas de texto (privacidade e termos): leitura confortável, sem exigir login. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate min-h-dvh">
      <SoftBackdrop />
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 pt-6 sm:pt-8">
        <Link href="/entrar" aria-label="Sincro, ir para a entrada" className="rounded-2xl">
          <Logo />
        </Link>
        <Link
          href="/entrar"
          className="inline-flex min-h-11 items-center rounded-2xl px-3 text-sm font-semibold text-brand underline-offset-4 hover:underline"
        >
          Entrar
        </Link>
      </header>
      <main className="mx-auto w-full max-w-3xl px-5 py-8 motion-safe:animate-surgir sm:py-10">{children}</main>
      <footer className="mx-auto flex w-full max-w-3xl flex-wrap justify-center gap-x-6 px-5 pb-10 text-sm">
        <Link
          href="/privacidade"
          className="inline-flex min-h-11 items-center font-medium text-ink-muted hover:text-brand"
        >
          Política de privacidade
        </Link>
        <Link href="/termos" className="inline-flex min-h-11 items-center font-medium text-ink-muted hover:text-brand">
          Termos de uso
        </Link>
      </footer>
    </div>
  );
}
