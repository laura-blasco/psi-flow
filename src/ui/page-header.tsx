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
          className="group -ml-2 inline-flex min-h-11 items-center gap-1 rounded-2xl px-2 text-sm font-medium text-ink-muted transition-colors hover:text-brand"
        >
          <ChevronLeft aria-hidden className="size-4 transition-transform group-hover:-translate-x-0.5" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-1.5 inline-flex rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-strong">
              {eyebrow}
            </p>
          )}
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight break-words sm:text-3xl">{title}</h1>
        </div>
        {children}
      </div>
    </div>
  );
}
