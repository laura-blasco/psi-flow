"use client";

import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";

import { matchesQuery } from "./search";
import { EmptyState } from "@/ui/empty-state";

export type PatientListItem = { id: string; full_name: string; phone: string | null };

/** Lista com busca instantânea (sem ir ao servidor a cada letra). */
export function PatientList({ patients, emptyText }: { patients: PatientListItem[]; emptyText: string }) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const visible = patients.filter((p) => matchesQuery(p.full_name, deferred));

  if (patients.length === 0) {
    return <EmptyState>{emptyText}</EmptyState>;
  }

  return (
    <div className="space-y-3">
      {patients.length > 5 && (
        <div className="relative">
          <label htmlFor="busca-paciente" className="sr-only">
            Buscar paciente
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted"
          />
          <input
            id="busca-paciente"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar pelo nome"
            autoComplete="off"
            className="min-h-11 w-full rounded-lg bg-surface-raised pr-4 pl-12 text-base text-ink shadow-inset ring-1 ring-line outline-none ring-inset placeholder:text-ink-muted/70"
          />
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {visible.length} paciente(s) encontrado(s)
      </p>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-hairline bg-surface shadow-raised">
        {visible.map((p) => (
          <li key={p.id}>
            <Link
              href={`/pacientes/${p.id}`}
              className="flex min-h-14 items-center gap-3 px-5 py-2 hover:bg-surface-raised"
            >
              <span
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong"
              >
                {p.full_name.trim().charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.full_name}</span>
                {p.phone && <span className="block truncate text-xs text-ink-muted">{p.phone}</span>}
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
            </Link>
          </li>
        ))}
        {visible.length === 0 && <li className="px-5 py-4 text-sm text-ink-muted">Ninguém com esse nome.</li>}
      </ul>
    </div>
  );
}
