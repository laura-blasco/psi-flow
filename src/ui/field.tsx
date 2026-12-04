import type { InputHTMLAttributes, ReactNode } from "react";

import { cn } from "./cn";
import { inputBase, inputError } from "./input-styles";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  /** Elemento à direita, dentro do campo (ex.: botão de mostrar senha). */
  endAdornment?: ReactNode;
};

/** Campo de formulário acessível: rótulo associado, erro anunciado e ligado ao input. */
export function Field({ label, name, error, hint, endAdornment, className, id, ...props }: FieldProps) {
  const inputId = id ?? `campo-${name}`;
  const describedBy = [error && `${inputId}-erro`, hint && `${inputId}-dica`].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={inputId} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(inputBase, "px-4", endAdornment ? "pr-12" : undefined, error && inputError)}
          {...props}
        />
        {endAdornment ? <div className="absolute inset-y-0 right-0 flex items-center">{endAdornment}</div> : null}
      </div>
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
