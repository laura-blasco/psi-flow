import type { TextareaHTMLAttributes } from "react";

import { cn } from "./cn";

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  name: string;
  error?: string;
  hint?: string;
};

export function TextArea({ label, name, error, hint, className, id, rows = 3, ...props }: TextAreaProps) {
  const inputId = id ?? `campo-${name}`;
  const describedBy = [error && `${inputId}-erro`, hint && `${inputId}-dica`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={inputId} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <textarea
        id={inputId}
        name={name}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "min-h-11 w-full rounded-xl bg-surface px-4 py-3 text-base text-ink shadow-inset outline-none placeholder:text-ink-muted/70",
          error && "ring-2 ring-danger",
        )}
        {...props}
      />
      {hint && !error && (
        <p id={`${inputId}-dica`} className="text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-erro`} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
