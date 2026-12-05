import { RefreshCcwDot } from "lucide-react";

export function Logo({ subtitle = true }: { subtitle?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-10 items-center justify-center rounded-2xl bg-brand text-peach shadow-brand">
        <RefreshCcwDot aria-hidden className="size-5" />
      </span>
      <span>
        <span className="block text-lg leading-tight font-bold tracking-tight">Sincro</span>
        {subtitle && <span className="block text-xs font-medium text-ink-muted">Gestão clínica</span>}
      </span>
    </div>
  );
}
