import { ChevronDown } from "lucide-react";

import { cn } from "./cn";

/**
 * Bloco que abre e fecha sem JavaScript (<details>). Usado para editar itens
 * de uma lista no lugar, sem trocar de tela.
 */
export function Disclosure({
  summary,
  children,
  defaultOpen,
  className,
}: {
  summary: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  return (
    <details
      open={defaultOpen}
      className={cn(
        "group rounded-card border border-hairline bg-surface shadow-raised transition-shadow open:shadow-lifted",
        className,
      )}
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-card px-5 py-3 transition-colors hover:bg-surface-sunken/60 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{summary}</span>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand transition-transform duration-300 group-open:rotate-180">
          <ChevronDown aria-hidden className="size-4" />
        </span>
      </summary>
      <div className="px-5 pb-5 motion-safe:group-open:animate-surgir">{children}</div>
    </details>
  );
}
