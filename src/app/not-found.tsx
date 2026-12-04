import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="text-sm font-semibold tracking-wider text-brand uppercase">Página não encontrada</p>
      <h1 className="text-2xl font-bold tracking-tight">Não encontramos o que você procurava.</h1>
      <Link href="/painel" className="min-h-11 py-3 font-semibold text-brand">
        Voltar para o painel
      </Link>
    </main>
  );
}
