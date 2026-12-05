import type { ButtonHTMLAttributes } from "react";

import { cn } from "./cn";

type Variant = "primary" | "soft" | "ghost" | "quiet";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-on-brand shadow-brand hover:-translate-y-0.5 hover:bg-brand-strong",
  soft: "bg-surface-raised text-brand shadow-raised-sm ring-1 ring-hairline ring-inset hover:-translate-y-0.5 hover:text-brand-strong hover:shadow-raised",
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
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold transition-all duration-200 ease-out select-none active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
