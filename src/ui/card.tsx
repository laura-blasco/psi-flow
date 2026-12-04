import type { HTMLAttributes } from "react";

import { cn } from "./cn";

/**
 * Cartão com relevo suave. Dentro de um link, levanta um pouquinho ao passar
 * o mouse ou focar, sem precisar de JavaScript.
 */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-card border border-white/70 bg-surface p-5 shadow-raised transition-all duration-300 ease-out sm:p-6",
        "[a:active>&]:translate-y-0 [a:active>&]:scale-[0.99] [a:focus-visible>&]:-translate-y-1 [a:focus-visible>&]:shadow-lifted [a:hover>&]:-translate-y-1 [a:hover>&]:shadow-lifted",
        className,
      )}
      {...props}
    />
  );
}
