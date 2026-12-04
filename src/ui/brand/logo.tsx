import { RefreshCcwDot } from "lucide-react";

export function Logo({ subtitle = true }: { subtitle?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-peach to-blush text-brand shadow-raised-sm">
        <RefreshCcwDot aria-hidden className="size-5" />
      </span>
      <span>
        <span className="block text-lg leading-tight font-bold tracking-tight">Sincro</span>
        {subtitle && (
          <span className="block text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
            Gestão clínica
          </span>
        )}
      </span>
    </div>
  );
}
