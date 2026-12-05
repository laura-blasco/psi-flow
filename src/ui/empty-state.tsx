import { CalmIllustration } from "./brand/calm-illustration";
import { cn } from "./cn";

/** Lista vazia com o cerebrozinho: deixa o "nada aqui ainda" mais simpático. */
export function EmptyState({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 rounded-card border border-dashed border-line bg-surface/60 px-5 py-6 text-center",
        className,
      )}
    >
      <CalmIllustration lazy sizes="80px" className="w-20" />
      <p className="max-w-xs text-sm text-ink-muted">{children}</p>
    </div>
  );
}
