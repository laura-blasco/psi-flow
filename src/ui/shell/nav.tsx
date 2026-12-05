"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { cn } from "../cn";
import { NAV_ITEMS, isActive, type NavItem } from "./nav-items";

/** Barra lateral: só em telas grandes. */
export function SideNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="space-y-1">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-200",
              active
                ? "bg-brand-soft font-semibold text-brand"
                : "text-ink-muted hover:bg-surface-sunken hover:text-ink",
            )}
          >
            <Icon aria-hidden className="size-[18px] shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Ajustes sai da barra do celular (abre pelo avatar no topo) para dar lugar ao botão de marcar.
 * Negócio também fica fora (a barra tem 4 itens e Marcar): no celular, entra pelo Painel e pelo Financeiro.
 */
const FORA_DA_BARRA = new Set(["/ajustes", "/negocio"]);
const BOTTOM_ITEMS = NAV_ITEMS.filter((item) => !FORA_DA_BARRA.has(item.href));

/**
 * Navegação inferior: só no celular. O botão de marcar atendimento fica no meio
 * da própria barra, então nunca cobre botões do conteúdo (antes ele flutuava
 * sobre a lista da agenda). Um véu na cor do fundo some com o conteúdo que
 * passa por trás.
 */
export function BottomNav() {
  const pathname = usePathname();
  const [left, right] = [BOTTOM_ITEMS.slice(0, 2), BOTTOM_ITEMS.slice(2)];
  return (
    <nav
      aria-label="Principal"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-canvas via-canvas/85 to-transparent" />
      <ul className="pointer-events-auto mx-auto grid max-w-lg grid-cols-5 items-end rounded-2xl border border-hairline bg-surface px-1 shadow-float">
        {left.map((item) => (
          <BottomLink key={item.href} item={item} active={isActive(pathname, item.href)} />
        ))}
        <li className="flex justify-center">
          <Suspense fallback={<NewAppointmentLink href="/agenda/nova" active={false} />}>
            <NewAppointmentButton pathname={pathname} />
          </Suspense>
        </li>
        {right.map((item) => (
          <BottomLink key={item.href} item={item} active={isActive(pathname, item.href)} />
        ))}
      </ul>
    </nav>
  );
}

function BottomLink({ item: { href, label, icon: Icon }, active }: { item: NavItem; active: boolean }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors active:scale-95",
          active ? "font-semibold text-brand" : "text-ink-muted",
        )}
      >
        <span
          className={cn(
            "flex h-8 w-12 items-center justify-center rounded-full transition-colors",
            active && "bg-brand-soft motion-safe:animate-pulinho",
          )}
        >
          <Icon aria-hidden className="size-5" />
        </span>
        {label}
      </Link>
    </li>
  );
}

/**
 * Botão do meio: na agenda, marca no dia que está aberto; no Financeiro vira
 * "Lançar" (entrada ou saída avulsa); no resto, marca atendimento para hoje.
 */
function NewAppointmentButton({ pathname }: { pathname: string }) {
  const params = useSearchParams();
  if (pathname === "/financeiro" || pathname.startsWith("/financeiro/")) {
    return (
      <CenterLink
        href="/financeiro/lancamentos?novo=1#novo"
        label="Lançar"
        ariaLabel="Lançar entrada ou saída"
        active={pathname === "/financeiro/lancamentos"}
      />
    );
  }
  const dia = pathname === "/agenda" ? params.get("dia") : null;
  const href = dia ? `/agenda/nova?dia=${encodeURIComponent(dia)}` : "/agenda/nova";
  return <NewAppointmentLink href={href} active={pathname === "/agenda/nova"} />;
}

function NewAppointmentLink({ href, active }: { href: string; active: boolean }) {
  return <CenterLink href={href} label="Marcar" ariaLabel="Marcar atendimento" active={active} />;
}

function CenterLink({
  href,
  label,
  ariaLabel,
  active,
}: {
  href: string;
  label: string;
  ariaLabel: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      aria-current={active ? "page" : undefined}
      className="group flex min-h-16 flex-col items-center justify-end gap-1 pb-2 text-[11px] font-semibold text-brand active:scale-95"
    >
      <span className="-mt-5 flex size-12 items-center justify-center rounded-full bg-brand text-on-brand shadow-brand ring-4 ring-surface transition-colors group-hover:bg-brand-strong">
        <Plus aria-hidden className="size-6" />
      </span>
      {label}
    </Link>
  );
}
