"use client";

import {
  CalendarRange,
  Check,
  Clock,
  Layers,
  Lightbulb,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Target,
  TriangleAlert,
  Undo2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { cents, centsToInput, formatBRL, parseBRL, type Cents } from "@/lib/format/money";
import { bpsToInput, parsePercentToBps } from "@/lib/format/percent";
import type { ServicoDoSimulador } from "@/modules/precificacao/campos";
import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { Disclosure } from "@/ui/disclosure";
import { EmptyState } from "@/ui/empty-state";
import { Field } from "@/ui/field";
import { PageHeader } from "@/ui/page-header";

import { aplicarCaminho } from "./aplicar";
import { duracaoDeReferencia, PADROES, servicoParaPlano } from "./campos";
import { caminhosDoPlano, rankingPorHora, type Caminho } from "./caminhos";
import {
  calcularPlano,
  capacidadeDasHoras,
  entradaPlanoSchema,
  MAX_SERVICOS_PLANO,
  type EntradaPlano,
  type ItemDoPlano,
  type ResultadoPlano,
  type ServicoDoPlano,
} from "./plano";

type Erros = Partial<Record<"meta" | "custos" | "outras" | "imposto" | "custoPorSessao" | "geral", string>>;

function horas(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

function plural(n: number, um: string, varios: string): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
}

const UNIDADE: Record<ServicoDoPlano["tipo"], [string, string]> = {
  atendimento: ["atendimento", "atendimentos"],
  pacote: ["pacote", "pacotes"],
  sublocacao: ["locação", "locações"],
};

function detalheDoServico(s: ServicoDoPlano): string {
  const preco = formatBRL(s.valorUnidade);
  if (s.tipo === "sublocacao") return `${preco} por locação`;
  if (s.tipo === "pacote") return `${preco} · ${s.encontrosPorUnidade} encontros de ${s.duracaoMin} min`;
  return `${preco} · ${s.duracaoMin} min`;
}

export function EstruturaForm({
  servicos: cadastro,
  custosFixosMes,
}: {
  servicos: ServicoDoSimulador[];
  /** Soma dos custos fixos do cadastro (consultórios e gerais). */
  custosFixosMes: Cents;
}) {
  const [etapa, setEtapa] = useState<"perguntas" | "plano">("perguntas");
  const [meta, setMeta] = useState("8.000,00");
  const [minutosPorSemana, setMinutosPorSemana] = useState<number>(PADROES.minutosPorSemana);
  const [diasPorSemana, setDiasPorSemana] = useState<number>(PADROES.diasPorSemana);
  const [semanasDeFolga, setSemanasDeFolga] = useState<number>(PADROES.semanasDeFolga);
  const [servicos, setServicos] = useState<ServicoDoPlano[]>(() =>
    cadastro.filter((s) => s.volumeDoMes > 0).map((s) => servicoParaPlano(s)),
  );
  const [custos, setCustos] = useState(centsToInput(custosFixosMes));
  const [outras, setOutras] = useState("");
  const [imposto, setImposto] = useState(bpsToInput(PADROES.impostoBp));
  const [custoPorSessao, setCustoPorSessao] = useState("");
  const [intervaloMin, setIntervaloMin] = useState<number>(PADROES.intervaloMin);

  const horasDaSemana = { minutosPorSemana, diasPorSemana, semanasDeFolga, intervaloMin };
  const duracaoRef = duracaoDeReferencia(servicos);
  const capacidade = capacidadeDasHoras(horasDaSemana, duracaoRef);

  const leitura = useMemo((): { entrada: EntradaPlano | null; erros: Erros } => {
    const erros: Erros = {};
    const dinheiro = (v: string, campo: keyof Erros, exemplo: string): Cents => {
      if (v.trim() === "") return cents(0);
      const c = parseBRL(v);
      if (c === null) erros[campo] = `Valor inválido. Ex.: ${exemplo}`;
      return c ?? cents(0);
    };
    const impostoBp = parsePercentToBps(imposto || "0");
    if (impostoBp === null) erros.imposto = "Percentual inválido. Ex.: 6";
    const bruta: EntradaPlano = {
      metaRendaMensal: dinheiro(meta, "meta", "8.000,00"),
      minutosPorSemana,
      diasPorSemana,
      semanasDeFolga,
      custosFixosMes: dinheiro(custos, "custos", "3.000,00"),
      outrasEntradasMes: dinheiro(outras, "outras", "600,00"),
      impostoBp: impostoBp ?? 0,
      custoPorSessao: dinheiro(custoPorSessao, "custoPorSessao", "25,00"),
      intervaloMin,
      servicos,
    };
    if (Object.keys(erros).length > 0) return { entrada: null, erros };
    const r = entradaPlanoSchema.safeParse(bruta);
    if (!r.success) {
      const issue = r.error.issues[0];
      const chave = String(issue?.path[0] ?? "");
      const campo: keyof Erros =
        chave === "metaRendaMensal"
          ? "meta"
          : chave === "custosFixosMes"
            ? "custos"
            : chave === "impostoBp"
              ? "imposto"
              : "geral";
      return { entrada: null, erros: { [campo]: issue?.message ?? "Confira os campos." } };
    }
    return { entrada: bruta, erros };
  }, [
    meta,
    minutosPorSemana,
    diasPorSemana,
    semanasDeFolga,
    custos,
    outras,
    imposto,
    custoPorSessao,
    intervaloMin,
    servicos,
  ]);

  const resultado = leitura.entrada ? calcularPlano(leitura.entrada) : null;
  const caminhos = leitura.entrada && resultado ? caminhosDoPlano(leitura.entrada, resultado) : [];
  const precoDoCadastro = new Map(cadastro.map((s) => [s.id, cents(s.precoUnidade)]));

  // Testar um caminho mexe no plano (nada é salvo); "Desfazer" volta ao que era antes.
  const [antesDoCaminho, setAntesDoCaminho] = useState<{
    servicos: ServicoDoPlano[];
    minutosPorSemana: number;
    meta: string;
  } | null>(null);
  const testarCaminho = (c: Caminho) => {
    if (!leitura.entrada) return;
    const novo = aplicarCaminho(leitura.entrada, c);
    setAntesDoCaminho({ servicos, minutosPorSemana, meta });
    setServicos(novo.servicos);
    setMinutosPorSemana(novo.minutosPorSemana);
    if (novo.metaRendaMensal !== leitura.entrada.metaRendaMensal) setMeta(centsToInput(novo.metaRendaMensal));
  };
  const desfazerCaminho = () => {
    if (!antesDoCaminho) return;
    setServicos(antesDoCaminho.servicos);
    setMinutosPorSemana(antesDoCaminho.minutosPorSemana);
    setMeta(antesDoCaminho.meta);
    setAntesDoCaminho(null);
  };
  const noPlano = new Set(servicos.map((s) => s.id));
  const paraAdicionar = cadastro.filter((s) => !noPlano.has(s.id));

  const alternar = (s: ServicoDoSimulador) =>
    setServicos((lista) =>
      lista.some((x) => x.id === s.id)
        ? lista.filter((x) => x.id !== s.id)
        : lista.length >= MAX_SERVICOS_PLANO
          ? lista
          : [...lista, servicoParaPlano(s, semanasDeFolga)],
    );
  const mudarServico = (id: string, mudanca: Partial<ServicoDoPlano>) =>
    setServicos((lista) => lista.map((s) => (s.id === id ? { ...s, ...mudanca } : s)));

  const passosDeHoras = (
    <div className="space-y-4">
      <Stepper
        rotulo="Horas por semana"
        dica="Só atendendo, sem contar o resto."
        valor={horas(minutosPorSemana)}
        menos={() => setMinutosPorSemana((m) => Math.max(60, m - 60))}
        mais={() => setMinutosPorSemana((m) => Math.min(80 * 60, diasPorSemana * 24 * 60, m + 60))}
      />
      <Stepper
        rotulo="Dias por semana"
        valor={String(diasPorSemana)}
        menos={() => setDiasPorSemana((d) => Math.max(1, Math.ceil(minutosPorSemana / (24 * 60)), d - 1))}
        mais={() => setDiasPorSemana((d) => Math.min(7, d + 1))}
      />
      <Capacidade capacidade={capacidade} duracao={duracaoRef} intervalo={intervaloMin} dias={diasPorSemana} />
    </div>
  );

  const passoDeFolga = (
    <Stepper
      rotulo="Semanas sem atender no ano"
      dica="Férias e feriados. Ajuda a calcular o mês médio."
      valor={String(semanasDeFolga)}
      menos={() => setSemanasDeFolga((s) => Math.max(0, s - 1))}
      mais={() => setSemanasDeFolga((s) => Math.min(26, s + 1))}
    />
  );

  if (etapa === "perguntas") {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <PageHeader title="Estrutura do negócio" />
          <p className="max-w-prose text-sm text-ink-muted">
            Quatro perguntas para montar seu plano: quanto quer receber, quanto quer trabalhar e o que oferece. Depois
            você ajusta tudo na mesma tela.
          </p>
        </div>
        <ol className="mx-auto max-w-2xl space-y-4">
          <Pergunta numero={1} titulo="Quanto quer receber por mês?" icone={Target}>
            <Field
              label="Valor por mês (R$)"
              name="meta"
              value={meta}
              onChange={(e) => setMeta(e.target.value)}
              inputMode="decimal"
              hint="O que quer levar para casa, já sem custos e impostos."
              error={leitura.erros.meta}
            />
          </Pergunta>
          <Pergunta numero={2} titulo="Quanto quer trabalhar?" icone={Clock}>
            {passosDeHoras}
          </Pergunta>
          <Pergunta numero={3} titulo="O que você oferece?" icone={Layers}>
            {cadastro.length === 0 ? (
              <SemServicos />
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-ink-muted">Toque para incluir ou tirar. Vêm do seu cadastro de serviços.</p>
                <ul className="flex flex-wrap gap-2">
                  {cadastro.map((s) => {
                    const ativo = noPlano.has(s.id);
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          aria-pressed={ativo}
                          onClick={() => alternar(s)}
                          className={cn(
                            "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-left text-sm font-semibold ring-1 transition-colors ring-inset",
                            ativo
                              ? "bg-brand-soft text-brand ring-brand/40"
                              : "bg-surface-raised text-ink-muted ring-line hover:text-ink",
                          )}
                        >
                          {ativo ? <Check aria-hidden className="size-4" /> : <Plus aria-hidden className="size-4" />}
                          {s.nome}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </Pergunta>
          <Pergunta numero={4} titulo="Quanto tempo de folga no ano?" icone={CalendarRange}>
            {passoDeFolga}
          </Pergunta>
        </ol>
        <div className="mx-auto flex max-w-2xl flex-wrap justify-end gap-3">
          <Button
            onClick={() => {
              setEtapa("plano");
              window.scrollTo({ top: 0 });
            }}
            disabled={!!leitura.erros.meta}
          >
            Ver meu plano
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="space-y-1">
        <PageHeader title="Estrutura do negócio">
          <Button
            variant="quiet"
            onClick={() => {
              setEtapa("perguntas");
              window.scrollTo({ top: 0 });
            }}
          >
            <RotateCcw aria-hidden className="size-4" />
            Refazer perguntas
          </Button>
        </PageHeader>
        <p className="max-w-prose text-sm text-ink-muted">
          Mexa nas quantidades e nas horas: o plano responde na hora. Nada aqui é salvo ainda.
        </p>
      </div>

      {/* Resumo fixo no celular, para ver o efeito de cada toque. */}
      <div className="sticky top-[4.5rem] z-20 lg:hidden">
        <a
          href="#resultado"
          className="flex min-h-12 items-center justify-between gap-3 rounded-lg bg-brand px-4 py-2 text-on-brand shadow-float"
        >
          <span className="min-w-0 truncate text-xs font-semibold">{resultado ? tituloCurto(resultado) : "Plano"}</span>
          <span className="text-lg font-bold whitespace-nowrap tabular-nums">
            {resultado ? formatBRL(resultado.renda) : "Confira os campos"}
          </span>
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <Secao icone={Target} titulo="Sua meta" id="sec-meta">
            <Field
              label="Quanto quer receber por mês (R$)"
              name="meta"
              value={meta}
              onChange={(e) => setMeta(e.target.value)}
              inputMode="decimal"
              hint="Já livre de custos e impostos."
              error={leitura.erros.meta}
            />
          </Secao>

          <Secao icone={Layers} titulo="Seus serviços" id="sec-servicos">
            {servicos.length === 0 && cadastro.length === 0 && <SemServicos />}
            {servicos.length === 0 && cadastro.length > 0 && (
              <p className="text-sm text-ink-muted">Nenhum serviço no plano. Inclua abaixo.</p>
            )}
            <ul className="divide-y divide-line" aria-label="Serviços do plano">
              {servicos.map((s) => {
                const item = resultado?.itens.find((i) => i.id === s.id);
                return (
                  <li key={s.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold break-words">{s.nome}</p>
                        <p className="text-sm text-ink-muted">{detalheDoServico(s)}</p>
                        {precoDoCadastro.has(s.id) && precoDoCadastro.get(s.id) !== s.valorUnidade && (
                          <p className="flex flex-wrap items-center gap-x-2 text-xs text-brand">
                            Testando este preço. No cadastro: {formatBRL(precoDoCadastro.get(s.id)!)}.
                            <button
                              type="button"
                              onClick={() => mudarServico(s.id, { valorUnidade: precoDoCadastro.get(s.id)! })}
                              className="min-h-11 font-semibold underline-offset-4 hover:underline"
                            >
                              Voltar ao preço do cadastro
                            </button>
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setServicos((l) => l.filter((x) => x.id !== s.id))}
                        aria-label={`Tirar ${s.nome} do plano`}
                        className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-sunken hover:text-ink"
                      >
                        <X aria-hidden className="size-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Stepper
                        rotulo={`Quantos ${UNIDADE[s.tipo][1]}`}
                        rotuloOculto
                        valor={String(s.quantidade)}
                        menos={() => mudarServico(s.id, { quantidade: Math.max(0, s.quantidade - 1) })}
                        mais={() => mudarServico(s.id, { quantidade: Math.min(500, s.quantidade + 1) })}
                      />
                      <Periodo
                        nome={s.nome}
                        valor={s.periodo}
                        onChange={(periodo) => mudarServico(s.id, { periodo })}
                      />
                    </div>
                    {item && <ResumoDoItem item={item} tipo={s.tipo} />}
                  </li>
                );
              })}
            </ul>
            {paraAdicionar.length > 0 && servicos.length < MAX_SERVICOS_PLANO && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-muted">Incluir do cadastro</p>
                <ul className="flex flex-wrap gap-2">
                  {paraAdicionar.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => alternar(s)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface-raised px-3 text-sm text-brand ring-1 ring-line ring-inset hover:text-brand-strong"
                      >
                        <Plus aria-hidden className="size-4" />
                        {s.nome}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Link
              href="/ajustes/servicos"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline-offset-4 hover:underline"
            >
              Cadastrar ou editar serviços
            </Link>
          </Secao>

          <Secao icone={Clock} titulo="Suas horas" id="sec-horas">
            {passosDeHoras}
            {passoDeFolga}
          </Secao>

          <Disclosure
            summary={
              <span className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-surface text-brand ring-1 ring-hairline ring-inset">
                  <SlidersHorizontal aria-hidden className="size-4" />
                </span>
                <span>
                  <span className="block font-semibold">Condições</span>
                  <span className="block text-xs text-ink-muted">
                    Custos fixos {custos ? `R$ ${custos}` : "—"} · imposto {imposto || "0"}%
                  </span>
                </span>
              </span>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Custos fixos por mês (R$)"
                name="custos"
                value={custos}
                onChange={(e) => setCustos(e.target.value)}
                inputMode="decimal"
                hint={`Do cadastro: ${formatBRL(custosFixosMes)}.`}
                error={leitura.erros.custos}
              />
              <Field
                label="Imposto (%)"
                name="imposto"
                value={imposto}
                onChange={(e) => setImposto(e.target.value)}
                inputMode="decimal"
                hint="Sobre o faturamento, ex.: Simples Nacional."
                error={leitura.erros.imposto}
              />
              <Field
                label="Custo por encontro (R$)"
                name="custoPorSessao"
                value={custoPorSessao}
                onChange={(e) => setCustoPorSessao(e.target.value)}
                inputMode="decimal"
                hint="Ex.: sala alugada por hora."
                error={leitura.erros.custoPorSessao}
              />
              <Field
                label="Outras entradas por mês (R$)"
                name="outras"
                value={outras}
                onChange={(e) => setOutras(e.target.value)}
                inputMode="decimal"
                hint="Que não sejam dos serviços acima."
                error={leitura.erros.outras}
              />
              <Stepper
                rotulo="Intervalo entre atendimentos"
                valor={`${intervaloMin} min`}
                menos={() => setIntervaloMin((m) => Math.max(0, m - 5))}
                mais={() => setIntervaloMin((m) => Math.min(120, m + 5))}
              />
            </div>
            <p className="mt-4 text-sm text-ink-muted">
              Os custos vêm de{" "}
              <Link
                href="/ajustes/consultorios"
                className="font-semibold text-brand underline-offset-4 hover:underline"
              >
                Consultórios e custos
              </Link>{" "}
              e as taxas, da média dos seus{" "}
              <Link href="/ajustes/canais" className="font-semibold text-brand underline-offset-4 hover:underline">
                canais
              </Link>{" "}
              nos últimos 3 meses.
            </p>
          </Disclosure>
        </div>

        <div className="lg:col-span-5">
          <div className="space-y-6">
            <Resultado
              resultado={resultado}
              erro={leitura.erros.geral}
              meta={leitura.entrada?.metaRendaMensal ?? null}
            />
            {resultado && (
              <Caminhos
                caminhos={caminhos}
                servicos={servicos}
                resultado={resultado}
                testar={testarCaminho}
                desfazer={antesDoCaminho ? desfazerCaminho : undefined}
              />
            )}
            {resultado && <Detalhes resultado={resultado} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function tituloCurto(r: ResultadoPlano): string {
  switch (r.situacao) {
    case "bate":
      return "Bate a meta · você leva";
    case "falta-dinheiro":
      return `Falta ${formatBRL(r.faltaParaMeta)} · você leva`;
    default:
      return "Não cabe nas horas · você leva";
  }
}

function Pergunta({
  numero,
  titulo,
  icone: Icone,
  children,
}: {
  numero: number;
  titulo: string;
  icone: typeof Target;
  children: ReactNode;
}) {
  const id = `pergunta-${numero}`;
  return (
    <li>
      <Card>
        <section aria-labelledby={id} className="space-y-4">
          <h2 id={id} className="flex items-center gap-3 font-semibold">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
              <Icone aria-hidden className="size-4" />
            </span>
            {numero}. {titulo}
          </h2>
          {children}
        </section>
      </Card>
    </li>
  );
}

function Secao({
  icone: Icone,
  titulo,
  id,
  children,
}: {
  icone: typeof Target;
  titulo: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <section aria-labelledby={id} className="space-y-4">
        <h2 id={id} className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-lg bg-surface text-brand ring-1 ring-hairline ring-inset">
            <Icone aria-hidden className="size-4" />
          </span>
          {titulo}
        </h2>
        {children}
      </section>
    </Card>
  );
}

/** Número com botões de menos e mais, de alvo grande para o polegar. */
function Stepper({
  rotulo,
  rotuloOculto,
  dica,
  valor,
  menos,
  mais,
}: {
  rotulo: string;
  rotuloOculto?: boolean;
  dica?: string;
  valor: string;
  menos: () => void;
  mais: () => void;
}) {
  return (
    <div role="group" aria-label={rotulo} className="flex flex-wrap items-center justify-between gap-3">
      {!rotuloOculto && (
        <div className="min-w-0">
          <p className="text-sm font-semibold">{rotulo}</p>
          {dica && <p className="text-xs text-ink-muted">{dica}</p>}
        </div>
      )}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={menos}
          aria-label={`Menos: ${rotulo}`}
          className="flex size-11 items-center justify-center rounded-lg bg-surface-raised text-brand ring-1 ring-line ring-inset hover:text-brand-strong active:scale-95"
        >
          <Minus aria-hidden className="size-4" />
        </button>
        <output aria-live="polite" className="min-w-16 text-center text-base font-bold whitespace-nowrap tabular-nums">
          {valor}
        </output>
        <button
          type="button"
          onClick={mais}
          aria-label={`Mais: ${rotulo}`}
          className="flex size-11 items-center justify-center rounded-lg bg-surface-raised text-brand ring-1 ring-line ring-inset hover:text-brand-strong active:scale-95"
        >
          <Plus aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

function Periodo({
  nome,
  valor,
  onChange,
}: {
  nome: string;
  valor: "semana" | "mes";
  onChange: (v: "semana" | "mes") => void;
}) {
  const opcoes: { v: "semana" | "mes"; rotulo: string }[] = [
    { v: "semana", rotulo: "por semana" },
    { v: "mes", rotulo: "por mês" },
  ];
  return (
    <div role="group" aria-label={`Período de ${nome}`} className="flex rounded-lg bg-surface-sunken p-1">
      {opcoes.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={valor === o.v}
          onClick={() => onChange(o.v)}
          className={cn(
            "min-h-11 rounded-lg px-3 text-sm font-semibold transition-colors",
            valor === o.v ? "bg-surface text-brand ring-1 ring-hairline ring-inset" : "text-ink-muted hover:text-ink",
          )}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

function Capacidade({
  capacidade,
  duracao,
  intervalo,
  dias,
}: {
  capacidade: ReturnType<typeof capacidadeDasHoras>;
  duracao: number;
  intervalo: number;
  dias: number;
}) {
  if (capacidade.porDia === 0) {
    return (
      <p className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
        Com essas horas em {plural(dias, "dia", "dias")}, não cabe um atendimento de {duracao} min por dia.
      </p>
    );
  }
  return (
    <div className="rounded-lg bg-positive-soft px-4 py-3 text-positive">
      <p className="font-semibold text-ink">
        Cabem cerca de {plural(capacidade.porDia, "atendimento", "atendimentos")} por dia
      </p>
      <p className="text-sm">
        {capacidade.porSemana.toLocaleString("pt-BR")} por semana · {capacidade.porMes.toLocaleString("pt-BR")} por mês
      </p>
      <p className="text-xs text-ink-muted">
        Atendimentos de {duracao} min com {intervalo} min de intervalo.
      </p>
    </div>
  );
}

function ResumoDoItem({ item, tipo }: { item: ItemDoPlano; tipo: ServicoDoPlano["tipo"] }) {
  const partes = [
    `${plural(item.unidadesMes, UNIDADE[tipo][0], UNIDADE[tipo][1])} no mês`,
    `deixa ${formatBRL(item.liquido)}`,
  ];
  if (item.minutosMes > 0) partes.push(`usa ${horas(item.minutosMes)}`);
  if (item.ganhoPorHora !== null) partes.push(`rende ${formatBRL(item.ganhoPorHora)}/h`);
  return <p className="text-xs text-ink-muted">{partes.join(" · ")}</p>;
}

function SemServicos() {
  return (
    <EmptyState>
      Cadastre seus serviços (valor, duração, pacote) para montar o plano.{" "}
      <Link href="/ajustes/servicos" className="font-semibold text-brand underline">
        Cadastrar serviços
      </Link>
    </EmptyState>
  );
}

function Resultado({
  resultado: r,
  erro,
  meta,
}: {
  resultado: ResultadoPlano | null;
  erro?: string;
  meta: Cents | null;
}) {
  if (!r || meta === null) {
    return (
      <Card id="resultado" className="scroll-mt-32">
        <p className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          {erro ?? "Confira os campos marcados para ver o plano."}
        </p>
      </Card>
    );
  }
  const bate = r.situacao === "bate";
  const cabe = r.minutosFaltando === 0;
  const titulo = !cabe
    ? `Não cabe: faltam ${horas(r.minutosFaltando)} no mês`
    : bate
      ? r.sobraAlemDaMeta > 0
        ? `Bate a meta, com ${formatBRL(r.sobraAlemDaMeta)} a mais`
        : "Bate a meta"
      : `Falta ${formatBRL(r.faltaParaMeta)} para a meta`;
  const pctAgenda =
    r.minutosNaAgenda > 0 ? Math.min(1000, Math.round((r.minutosUsados / r.minutosNaAgenda) * 1000)) : 0;
  const pctMeta = meta > 0 ? Math.max(0, Math.min(1000, Math.round((r.renda / meta) * 1000))) : 1000;

  return (
    <Card id="resultado" className="scroll-mt-32 space-y-6">
      <h2 className="sr-only">Seu plano</h2>
      <p aria-live="polite" className="sr-only">
        {titulo}. Você leva {formatBRL(r.renda)} por mês.
      </p>
      <div
        className={cn(
          "flex gap-2 rounded-lg px-4 py-3 font-semibold",
          bate && cabe ? "bg-positive-soft text-positive" : "bg-danger-soft text-danger",
        )}
      >
        {bate && cabe ? (
          <Check aria-hidden className="mt-0.5 size-4 shrink-0" />
        ) : (
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
        )}
        {titulo}
      </div>

      <section aria-labelledby="res-renda" className="space-y-2">
        <h3 id="res-renda" className="text-sm font-semibold text-ink-muted">
          Você leva por mês
        </h3>
        <p className="text-3xl font-bold tabular-nums">{formatBRL(r.renda)}</p>
        <Barra milesimos={pctMeta} cor={bate ? "fill-positive" : "fill-brand"} />
        <p className="text-xs text-ink-muted">Meta: {formatBRL(meta)}</p>
      </section>

      <section aria-labelledby="res-agenda" className="space-y-2">
        <h3 id="res-agenda" className="text-sm font-semibold text-ink-muted">
          Sua agenda no mês
        </h3>
        <p className="text-sm">
          Usa <strong className="tabular-nums">{horas(r.minutosUsados)}</strong> de{" "}
          <strong className="tabular-nums">{horas(r.minutosNaAgenda)}</strong>
          {r.minutosNaAgenda > 0 && ` (${Math.round((r.minutosUsados / r.minutosNaAgenda) * 100)}%)`}
        </p>
        <Barra milesimos={pctAgenda} cor={cabe ? "fill-brand" : "fill-danger"} />
        <p className="text-xs text-ink-muted">
          {cabe
            ? r.minutosLivres > 0
              ? `Sobram ${horas(r.minutosLivres)} livres no mês.`
              : "Agenda cheia."
            : "Abra mais horas, tire quantidades ou troque por serviços que rendem mais por hora."}
        </p>
      </section>
    </Card>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="min-w-0 break-words text-ink-muted">{rotulo}</dt>
      <dd className="whitespace-nowrap tabular-nums">{valor}</dd>
    </div>
  );
}

/** Barra de progresso em SVG (o CSP bloqueia `style` inline). */
function Barra({ milesimos, cor }: { milesimos: number; cor: string }) {
  return (
    <div aria-hidden className="h-3 overflow-hidden rounded-full bg-surface-sunken">
      <svg className="block size-full" viewBox="0 0 1000 12" preserveAspectRatio="none">
        <rect x="0" width={milesimos} height="12" className={cn(cor, "motion-safe:transition-all")} />
      </svg>
    </div>
  );
}

function Detalhes({ resultado: r }: { resultado: ResultadoPlano }) {
  return (
    <Card className="space-y-6">
      <PorHora resultado={r} />

      <section aria-labelledby="res-conta" className="space-y-2">
        <h3 id="res-conta" className="text-sm font-semibold text-ink-muted">
          De onde vem
        </h3>
        <dl className="space-y-1.5 text-sm">
          {r.itens
            .filter((i) => i.unidadesMes > 0)
            .map((i) => (
              <Linha key={i.id} rotulo={i.nome} valor={formatBRL(i.liquido)} />
            ))}
          {r.outrasEntradasMes > 0 && <Linha rotulo="Outras entradas" valor={formatBRL(r.outrasEntradasMes)} />}
          <Linha rotulo="Custos fixos" valor={`− ${formatBRL(r.custosFixosMes)}`} />
          <div className="flex justify-between gap-3 border-t border-line pt-2 font-semibold">
            <dt>Você leva</dt>
            <dd className="whitespace-nowrap tabular-nums">{formatBRL(r.renda)}</dd>
          </div>
        </dl>
        <p className="text-xs text-ink-muted">
          Valores dos serviços já sem imposto, taxas e custo por encontro. Faturamento previsto:{" "}
          {formatBRL(r.faturamento)}.
        </p>
      </section>

      <p className="text-xs text-ink-muted">
        Quer o preço mínimo por sessão e mais detalhes?{" "}
        <Link href="/financeiro/simulador" className="font-semibold text-brand underline-offset-4 hover:underline">
          Simulador detalhado
        </Link>
      </p>
    </Card>
  );
}

function PorHora({ resultado }: { resultado: ResultadoPlano }) {
  const ranking = rankingPorHora(resultado);
  if (ranking.length < 2) return null;
  const maior = ranking[0]!.ganhoPorHora;
  return (
    <section aria-labelledby="res-hora" className="space-y-2">
      <h3 id="res-hora" className="text-sm font-semibold text-ink-muted">
        Quanto cada hora rende
      </h3>
      <ul className="space-y-2">
        {ranking.map((x, i) => (
          <li key={x.id} className="space-y-1">
            <div className="flex justify-between gap-3 text-sm">
              <span className="min-w-0 break-words">{x.nome}</span>
              <span className="font-semibold whitespace-nowrap tabular-nums">{formatBRL(x.ganhoPorHora)}/h</span>
            </div>
            <Barra
              milesimos={maior > 0 ? Math.max(0, Math.round((x.ganhoPorHora / maior) * 1000)) : 0}
              cor={i === 0 ? "fill-brand" : "fill-ink-muted/40"}
            />
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink-muted">Já sem imposto, taxas e custo por encontro, contando o intervalo.</p>
    </section>
  );
}

function unidadesDe(servicos: readonly ServicoDoPlano[], id: string, n: number): string {
  const tipo = servicos.find((s) => s.id === id)?.tipo ?? "atendimento";
  return plural(n, UNIDADE[tipo][0], UNIDADE[tipo][1]);
}

function textoDoCaminho(
  c: Caminho,
  servicos: readonly ServicoDoPlano[],
): { titulo: string; texto: string; acao: string } {
  switch (c.tipo) {
    case "preco":
      return c.realista
        ? {
            titulo: `Cobrar ${formatBRL(c.precoNovo)} em ${c.nome}`,
            texto: `Hoje ${formatBRL(c.precoAtual)}. Fecha a meta com a mesma agenda.`,
            acao: "Testar este preço",
          }
        : {
            titulo: "Só com preço não fecha",
            texto: `Seria preciso cobrar ${formatBRL(c.precoNovo)} em ${c.nome} (hoje ${formatBRL(
              c.precoAtual,
            )}). Combine com mais atendimentos ou outro caminho.`,
            acao: "",
          };
    case "mais":
      return {
        titulo: `Mais ${unidadesDe(servicos, c.servicoId, c.unidadesMes)} de ${c.nome} por mês`,
        texto: `É o que mais rende por hora. Usa mais ${horas(c.minutosMes)}${
          c.cabe ? " e cabe nas suas horas." : ", e aí passa das suas horas."
        }`,
        acao: "Testar",
      };
    case "abrir-horas":
      return {
        titulo: `Abrir mais ${horas(c.minutosPorSemana)} por semana`,
        texto: "Assim tudo o que está no plano cabe na agenda.",
        acao: "Testar",
      };
    case "cortar":
      return {
        titulo: `Tirar ${unidadesDe(servicos, c.servicoId, c.unidadesMes)} de ${c.nome} por mês`,
        texto: `É o que rende menos por hora. Libera horas, e o mês fica ${formatBRL(c.perdaMensal)} menor.`,
        acao: "Testar",
      };
    case "meta":
      return {
        titulo: `Ajustar a meta para ${formatBRL(c.metaPossivel)}`,
        texto: "É o que este plano entrega hoje, sem mudar mais nada.",
        acao: "Usar esta meta",
      };
    case "folga":
      return {
        titulo: `Ainda cabem ${unidadesDe(servicos, c.servicoId, c.unidadesMes)} de ${c.nome} por mês`,
        texto: `Você tem ${horas(c.minutosLivres)} livres no mês. Seriam mais ${formatBRL(
          c.ganhoMensal,
        )}, ou guarde as horas para estudo e supervisão.`,
        acao: "Testar",
      };
  }
}

function Caminhos({
  caminhos,
  servicos,
  resultado,
  testar,
  desfazer,
}: {
  caminhos: Caminho[];
  servicos: readonly ServicoDoPlano[];
  resultado: ResultadoPlano;
  testar: (c: Caminho) => void;
  desfazer?: () => void;
}) {
  if (caminhos.length === 0 && !desfazer) return null;
  const fechado = resultado.situacao === "bate";
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <Lightbulb aria-hidden className="size-4" />
          </span>
          {fechado ? "Plano fechado. E agora?" : "Caminhos para fechar o plano"}
        </h2>
        {desfazer && (
          <Button variant="quiet" onClick={desfazer}>
            <Undo2 aria-hidden className="size-4" />
            Desfazer
          </Button>
        )}
      </div>
      {caminhos.length > 0 && (
        <ul className="divide-y divide-line">
          {caminhos.map((c) => {
            const t = textoDoCaminho(c, servicos);
            return (
              <li key={c.tipo} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-semibold">{t.titulo}</p>
                  <p className="text-sm text-ink-muted">{t.texto}</p>
                </div>
                {t.acao && (
                  <Button variant="soft" onClick={() => testar(c)}>
                    {t.acao}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-ink-muted">
        Cada caminho muda uma coisa só. Testar mexe no plano desta tela, não no seu cadastro.
      </p>
    </Card>
  );
}
