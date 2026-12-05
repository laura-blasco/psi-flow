"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Atalho só vale fora de campos de texto e sem Ctrl/Cmd/Alt (não briga com o navegador). */
function ignore(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return true;
  const el = event.target as HTMLElement | null;
  return Boolean(el?.closest("input, textarea, select, [contenteditable=true]"));
}

/** Monta um mapa tecla → endereço e navega ao apertar. */
export function KeyboardShortcuts({ keys }: { keys: Record<string, string> }) {
  const router = useRouter();
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (ignore(event)) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const href = keys[key];
      if (!href) return;
      event.preventDefault();
      router.push(href);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keys, router]);
  return null;
}

/** Legenda dos atalhos, só em telas grandes (no celular não há teclado). */
export function ShortcutHint({ items }: { items: [string, string][] }) {
  return (
    <p className="hidden text-xs text-ink-muted lg:block">
      Atalhos:{" "}
      {items.map(([key, label], i) => (
        <span key={key}>
          {i > 0 && " · "}
          <kbd className="rounded-md bg-surface px-1.5 py-0.5 font-sans font-semibold text-ink ring-1 ring-hairline ring-inset">
            {key}
          </kbd>{" "}
          {label}
        </span>
      ))}
    </p>
  );
}
