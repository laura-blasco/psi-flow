import type { ButtonHTMLAttributes } from "react";

import { cn } from "./cn";

type Variant = "primary" | "soft" | "ghost";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-on-brand shadow-raised-sm hover:bg-brand-strong active:shadow-inset",
  soft: "bg-surface text-brand shadow-raised-sm hover:text-brand-strong active:shadow-inset",
  ghost: "text-ink-muted hover:text-ink",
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
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-60",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
