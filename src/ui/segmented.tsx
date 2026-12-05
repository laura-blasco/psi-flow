"use client";

import { cn } from "./cn";

type Option<T extends string> = { value: T; label: string; icon?: React.ReactNode };

/** Escolha de um toque entre poucas opções (mesmo visual da modalidade). */
export function Segmented<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
}: {
  legend: string;
  name?: string;
  value: T;
  onChange: (v: T) => void;
  options: Option<T>[];
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 block text-sm font-semibold text-ink">{legend}</legend>
      {name && <input type="hidden" name={name} value={value} />}
      {/* No celular ocupa a largura toda; no computador fica compacto, do tamanho das opções. */}
      <div
        className={cn(
          "grid w-full gap-2 md:inline-grid md:w-auto md:auto-cols-fr md:grid-flow-col md:grid-cols-none",
          options.length === 3 ? "grid-cols-3" : "grid-cols-2",
        )}
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition-colors md:min-h-10 md:px-5",
              value === o.value
                ? "bg-brand text-on-brand"
                : "bg-surface text-ink-muted ring-1 ring-hairline ring-inset hover:bg-surface-sunken hover:text-ink",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
