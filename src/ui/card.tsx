import type { HTMLAttributes } from "react";

import { cn } from "./cn";

/**
 * Cartão branco com borda de 1px. Dentro de um link, a borda escurece ao
 * passar o mouse ou focar, sem precisar de JavaScript.
 */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-card border border-hairline bg-surface p-5 shadow-raised transition-colors duration-200 sm:p-6",
        "[a:focus-visible>&]:border-ink-muted/40 [a:hover>&]:border-ink-muted/40",
        className,
      )}
      {...props}
    />
  );
}
