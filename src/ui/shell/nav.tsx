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
              "group flex min-h-12 items-center gap-3.5 rounded-2xl px-4 text-sm transition-all duration-200",
              active
                ? "bg-surface font-semibold text-brand shadow-raised-sm"
                : "text-ink-muted hover:translate-x-0.5 hover:bg-white/50 hover:text-ink",
            )}
          >
            <span
              className={cn(
                "flex size-8 items-center justify-center rounded-xl transition-colors",
                active ? "bg-brand-soft" : "group-hover:bg-white/70",
              )}
            >
              <Icon aria-hidden className="size-[18px]" />
            </span>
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
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 rounded-[1.75rem] border border-white/70 bg-surface/85 px-1 shadow-[0_12px_32px_-8px_rgb(122_31_61/0.25)] backdrop-blur-md">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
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
        })}
      </ul>
    </nav>
  );
}
