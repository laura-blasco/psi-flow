import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function PageHeader({
  title,
  eyebrow,
  back,
  children,
}: {
  title: string;
  eyebrow?: string;
  back?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      {back && (
        <Link
          href={back.href}
          className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && <p className="text-xs font-semibold tracking-wider text-brand uppercase">{eyebrow}</p>}
          <h1 className="text-2xl font-bold tracking-tight break-words">{title}</h1>
        </div>
        {children}
      </div>
    </div>
  );
}
