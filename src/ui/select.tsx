import { ChevronDown } from "lucide-react";
import type { SelectHTMLAttributes } from "react";

import { cn } from "./cn";

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  name: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  error?: string;
};

/** Seleção nativa: no celular abre o seletor do próprio sistema, que é o mais rápido. */
export function Select({ label, name, options, error, className, id, ...props }: SelectProps) {
  const inputId = id ?? `campo-${name}`;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={inputId} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <div className="relative">
        <select
          id={inputId}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-erro` : undefined}
          className={cn(
            "min-h-11 w-full appearance-none rounded-xl bg-surface py-2 pr-10 pl-4 text-base text-ink shadow-inset outline-none",
            error && "ring-2 ring-danger",
          )}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-ink-muted"
        />
      </div>
      {error && (
        <p id={`${inputId}-erro`} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
