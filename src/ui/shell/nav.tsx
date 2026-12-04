"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "../cn";
import { NAV_ITEMS, isActive } from "./nav-items";

/** Barra lateral: só em telas grandes. */
export function SideNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="space-y-2">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3.5 rounded-xl px-4 text-sm transition-all",
              active ? "font-semibold text-brand shadow-inset" : "text-ink-muted hover:text-ink",
            )}
          >
            <Icon aria-hidden className="size-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Navegação inferior: só no celular, fixa e respeitando a área segura do aparelho. */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/60 bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_12px_rgb(120_96_102/0.12)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active ? "font-semibold text-brand" : "text-ink-muted",
                )}
              >
                <span
                  className={cn("flex h-8 w-12 items-center justify-center rounded-full", active && "bg-brand-soft")}
                >
                  <Icon aria-hidden className="size-5" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
