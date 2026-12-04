import Link from "next/link";

import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";

import { ATUALIZADO_EM, RESPONSAVEL, ROTULOS, camposPendentes, type Responsavel } from "./responsavel";

/** Um dado de RESPONSAVEL, ou um aviso bem visível enquanto ele não foi preenchido. */
export function Dado({ campo }: { campo: keyof Responsavel }) {
  const valor = RESPONSAVEL[campo];
  if (valor && valor.trim() !== "") return <>{valor}</>;
  return (
    <mark className="rounded-md border border-dashed border-danger bg-danger-soft px-1.5 py-0.5 font-semibold text-danger">
      [a preencher: {ROTULOS[campo]}]
    </mark>
  );
}

/** Faixa no topo enquanto faltar algum dado do responsável. Some sozinha quando tudo estiver preenchido. */
function FaixaPendencias() {
  const pendentes = camposPendentes(RESPONSAVEL);
  if (pendentes.length === 0) return null;
  return (
    <p role="note" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
      Versão preliminar: faltam {pendentes.map((c) => ROTULOS[c]).join(", ")}. Este texto ainda precisa da revisão de um
      advogado.
    </p>
  );
}

export type SecaoIndice = { id: string; titulo: string };

export function Documento({
  titulo,
  resumo,
  indice,
  outro,
  children,
}: {
  titulo: string;
  resumo: React.ReactNode;
  indice: SecaoIndice[];
  outro: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <article className="space-y-6">
      <header className="space-y-3">
        <p className="inline-flex rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold tracking-wide text-brand-strong">
          Atualizado em {ATUALIZADO_EM}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{titulo}</h1>
        <FaixaPendencias />
      </header>

      <Card className="space-y-3 bg-surface-raised">
        <h2 className="text-base font-bold">Em poucas palavras</h2>
        <div className="space-y-2 text-[0.95rem] leading-relaxed text-ink">{resumo}</div>
      </Card>

      <nav aria-label="Nesta página">
        <Card>
          <h2 className="mb-2 text-sm font-semibold tracking-wider text-ink-muted uppercase">Nesta página</h2>
          <ol className="grid gap-x-6 sm:grid-cols-2">
            {indice.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex min-h-11 items-center gap-2 text-sm font-medium text-brand underline-offset-4 hover:underline"
                >
                  <span className="w-5 shrink-0 text-ink-muted tabular-nums">{i + 1}.</span>
                  {s.titulo}
                </a>
              </li>
            ))}
          </ol>
        </Card>
      </nav>

      <Card className="space-y-10 p-5 sm:p-8">{children}</Card>

      <p className="text-center text-sm text-ink-muted">
        Veja também:{" "}
        <Link href={outro.href} className="font-semibold text-brand underline-offset-4 hover:underline">
          {outro.label}
        </Link>
      </p>
    </article>
  );
}

export function Secao({
  id,
  numero,
  titulo,
  children,
}: {
  id: string;
  numero: number;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="scroll-mt-6 space-y-3">
      <h2 id={`${id}-titulo`} className="text-lg font-bold tracking-tight text-brand-strong">
        {numero}. {titulo}
      </h2>
      <div className="space-y-3 text-[0.95rem] leading-relaxed text-ink [&_strong]:font-semibold">{children}</div>
    </section>
  );
}

export function Subtitulo({ children }: { children: React.ReactNode }) {
  return <h3 className="pt-1 text-base font-semibold text-ink">{children}</h3>;
}

export function Lista({ children, className }: { children: React.ReactNode; className?: string }) {
  return <ul className={cn("list-disc space-y-1.5 pl-5 marker:text-brand", className)}>{children}</ul>;
}

export function LinkExterno({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold break-words text-brand underline underline-offset-4"
    >
      {children}
    </a>
  );
}
