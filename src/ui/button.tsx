import type { ButtonHTMLAttributes } from "react";

import { cn } from "./cn";

type Variant = "primary" | "soft" | "ghost" | "quiet";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-on-brand hover:bg-brand-strong",
  soft: "bg-surface text-brand ring-1 ring-hairline ring-inset hover:bg-surface-sunken hover:text-brand-strong",
  ghost: "text-ink-muted hover:bg-surface-sunken hover:text-ink",
  /* Ação secundária em bordô, sem fundo: ao lado de botões mais importantes. */
  quiet: "text-brand hover:bg-surface-sunken hover:text-brand-strong",
};

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors duration-200 ease-out select-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
