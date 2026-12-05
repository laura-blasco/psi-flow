"use client";

import { CalendarRange, Pencil, Plus, Receipt, RotateCcw, Target, Trash2, TriangleAlert, Wallet } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { cents, centsToInput, formatBRL, type Cents } from "@/lib/format/money";
import { bpsToInput, formatBps } from "@/lib/format/percent";
import type { SugestoesDoSimulador } from "@/modules/financeiro/dados";
import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { Field } from "@/ui/field";
import { PageHeader } from "@/ui/page-header";

import { avisosDoSimulador } from "./avisos";
import { CAMPOS_INICIAIS, lerCampos, type CamposSimulador, type ErrosCampos } from "./campos";
import { simular, somarCustos, type EntradaSimulador, type ResultadoSimulador } from "./simulador";

/** Mesmo limite do schema do módulo. */
const MAX_CUSTOS = 50;
const ID_ADICIONAR = "simulador-adicionar-custo";

/** De onde veio o valor pré-preenchido em "outras entradas". */
function dicaOutrasEntradas(s: SugestoesDoSimulador): string {
  const partes: string[] = [];
  if (s.sublocacaoDoMes) partes.push(`sublocação prevista ${formatBRL(cents(s.sublocacaoDoMes))}`);
  if (s.avulsasDoMes) partes.push(`entradas avulsas ${formatBRL(cents(s.avulsasDoMes))}`);
  if (partes.length === 0) return "Abate dos custos. Ex.: o que você recebe sublocando a sala.";
  return `Abate dos custos. Preenchido com este mês: ${partes.join(" + ")}.`;
}

const sessoes = (n: number) => `${n.toLocaleString("pt-BR")} ${n === 1 ? "sessão" : "sessões"}`;

export function SimuladorForm({
  iniciais = CAMPOS_INICIAIS,
  custosDoCadastro = false,
  sugestoes = { custoPorSessao: [], taxas: [], sublocacaoDoMes: 0 },
}: {
  iniciais?: CamposSimulador;
  /** Os custos iniciais vieram do cadastro de consultórios (e não do exemplo). */
  custosDoCadastro?: boolean;
  sugestoes?: SugestoesDoSimulador;
}) {
  const [campos, setCampos] = useState<CamposSimulador>(iniciais);
  const novoId = useId();
  const [contador, setContador] = useState(0);
  // Para onde levar o foco do teclado depois de adicionar ou remover um custo.
  const focoPendente = useRef<string | null>(null);

  useEffect(() => {
    if (!focoPendente.current) return;
    document.getElementById(focoPendente.current)?.focus();
    focoPendente.current = null;
  });

  const set =
    <K extends keyof CamposSimulador>(campo: K) =>
    (ev: { target: { value: string } }) =>
      setCampos((c) => ({ ...c, [campo]: ev.target.value }));

  const leitura = useMemo(() => lerCampos(campos), [campos]);
  const simulacao = useMemo(() => (leitura.ok ? simular(leitura.entrada) : null), [leitura]);
  const erros: ErrosCampos = leitura.ok ? {} : leitura.erros;
  const resultado = simulacao?.ok ? simulacao.resultado : null;

  const totalCustos = leitura.ok ? somarCustos(leitura.entrada.custosFixos) : null;

  function alterarCusto(id: string, campo: "rotulo" | "valor", valor: string) {
    setCampos((c) => ({ ...c, custos: c.custos.map((item) => (item.id === id ? { ...item, [campo]: valor } : item)) }));
  }

  function adicionarCusto() {
    const id = `${novoId}-${contador}`;
    setContador((n) => n + 1);
    setCampos((c) => ({ ...c, custos: [...c.custos, { id, rotulo: "", valor: "" }] }));
    focoPendente.current = `campo-custo-rotulo-${id}`;
  }

  function removerCusto(id: string) {
    const i = campos.custos.findIndex((item) => item.id === id);
    const vizinho = campos.custos[i + 1] ?? campos.custos[i - 1];
    setCampos((c) => ({ ...c, custos: c.custos.filter((item) => item.id !== id) }));
    focoPendente.current = vizinho ? `campo-custo-rotulo-${vizinho.id}` : ID_ADICIONAR;
  }

  function recomecar() {
    setCampos(iniciais);
  }

  const preencher = (campo: "taxas" | "custoPorSessao", valor: string) => setCampos((c) => ({ ...c, [campo]: valor }));

  const limiteCustos = campos.custos.length >= MAX_CUSTOS;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="space-y-1">
        <PageHeader title="Simulador de hora clínica" back={{ href: "/financeiro", label: "Financeiro" }} />
        <p className="max-w-prose text-sm text-ink-muted">
          Descubra o menor preço por sessão que paga suas contas e chega na sua meta, e quantos atendimentos cabem na
          sua agenda. Nada aqui é salvo: ajuste à vontade.
        </p>
      </div>

      {/* Resumo fixo no celular, para ver o efeito de cada campo enquanto digita. */}
      <div className="sticky top-[4.5rem] z-20 lg:hidden">
        <a
          href="#resultado"
          className="flex min-h-12 items-center justify-between rounded-2xl bg-brand px-4 py-2 text-on-brand shadow-float"
        >
          <span className="text-xs font-semibold">Preço mínimo · ver detalhes</span>
          <span className="text-lg font-bold tabular-nums">
            {resultado ? formatBRL(resultado.precoMinimo) : leitura.ok ? "—" : "Confira os campos"}
          </span>
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <Secao icone={Receipt} titulo="Custos fixos do mês" id="sec-custos">
            {custosDoCadastro ? (
              <p className="text-sm text-ink-muted">
                Já trouxemos os custos dos seus consultórios e os custos gerais, pelo peso de cada mês. Mude os valores
                para simular: nada aqui altera o cadastro.{" "}
                <Link
                  href="/ajustes/consultorios"
                  className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline"
                >
                  <Pencil aria-hidden className="size-3.5" />
                  Editar custos
                </Link>
              </p>
            ) : (
              <p className="text-sm text-ink-muted">
                Tudo que você paga todo mês, atendendo ou não. Este é um exemplo:{" "}
                <Link
                  href="/ajustes/consultorios"
                  className="font-semibold text-brand underline-offset-4 hover:underline"
                >
                  cadastre seus consultórios e custos
                </Link>{" "}
                e eles entram aqui sozinhos.
              </p>
            )}
            <ul className="space-y-4">
              {campos.custos.map((item, i) => (
                <li
                  key={item.id}
                  className="grid grid-cols-[1fr_auto] items-end gap-x-2 gap-y-3 sm:grid-cols-[1fr_9rem_auto]"
                >
                  <Field
                    label={
                      item.origem && item.origem.tipo !== "manual" ? `Custo ${i + 1} · do cadastro` : `Custo ${i + 1}`
                    }
                    name={`custo-rotulo-${item.id}`}
                    value={item.rotulo}
                    placeholder="Ex.: aluguel"
                    autoComplete="off"
                    maxLength={80}
                    onChange={(ev) => alterarCusto(item.id, "rotulo", ev.target.value)}
                    className="col-span-2 sm:col-span-1"
                  />
                  <Field
                    label="Valor por mês (R$)"
                    name={`custo-valor-${item.id}`}
                    value={item.valor}
                    inputMode="decimal"
                    placeholder="0,00"
                    autoComplete="off"
                    error={erros[`custo-${item.id}`]}
                    onChange={(ev) => alterarCusto(item.id, "valor", ev.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => removerCusto(item.id)}
                    aria-label={`Remover ${item.rotulo || `custo ${i + 1}`}`}
                    className={cn(
                      "flex size-11 items-center justify-center rounded-xl text-ink-muted hover:text-ink",
                      erros[`custo-${item.id}`] && "mb-5",
                    )}
                  >
                    <Trash2 aria-hidden className="size-5" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button
                id={ID_ADICIONAR}
                variant="soft"
                onClick={adicionarCusto}
                disabled={limiteCustos}
                aria-describedby={limiteCustos ? "simulador-limite-custos" : undefined}
              >
                <Plus aria-hidden className="size-4" />
                Adicionar custo
              </Button>
              <p className="text-sm">
                Total: <strong className="tabular-nums">{totalCustos !== null ? formatBRL(totalCustos) : "—"}</strong>
              </p>
            </div>
            <Field
              label="Sublocação e outras entradas fixas por mês (R$)"
              name="outrasEntradas"
              value={campos.outrasEntradas}
              onChange={set("outrasEntradas")}
              inputMode="decimal"
              placeholder="0,00"
              hint={dicaOutrasEntradas(sugestoes)}
              error={erros.outrasEntradas}
            />
            {limiteCustos && (
              <p id="simulador-limite-custos" className="text-xs text-ink-muted">
                Limite de {MAX_CUSTOS} custos. Agrupe os menores numa linha só.
              </p>
            )}
            {erros.custos && <Erro>{erros.custos}</Erro>}
          </Secao>

          <Secao icone={Target} titulo="Sua meta" id="sec-meta">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Quanto quer ganhar por mês (R$)"
                name="meta"
                value={campos.meta}
                onChange={set("meta")}
                inputMode="decimal"
                hint="Já livre de custos e impostos."
                error={erros.meta}
              />
              <Field
                label="Quanto cobra hoje por sessão (R$)"
                name="precoAtual"
                value={campos.precoAtual}
                onChange={set("precoAtual")}
                inputMode="decimal"
                placeholder="Opcional"
                hint="Para comparar com o sugerido."
                error={erros.precoAtual}
              />
            </div>
          </Secao>

          <Secao icone={Wallet} titulo="Impostos e taxas" id="sec-impostos">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                label="Imposto (%)"
                name="imposto"
                value={campos.imposto}
                onChange={set("imposto")}
                inputMode="decimal"
                hint="Ex.: 6 no Simples."
                error={erros.imposto}
              />
              <Field
                label="Taxas (%)"
                name="taxas"
                value={campos.taxas}
                onChange={set("taxas")}
                inputMode="decimal"
                hint="Cartão ou plataforma."
                error={erros.taxas}
              />
              <Field
                label="Custo por sessão (R$)"
                name="custoPorSessao"
                value={campos.custoPorSessao}
                onChange={set("custoPorSessao")}
                inputMode="decimal"
                hint="Ex.: sala por hora."
                error={erros.custoPorSessao}
              />
            </div>
            <Sugestoes
              titulo="Taxas dos seus canais"
              itens={sugestoes.taxas.map((t) => ({
                rotulo: `${t.rotulo}: ${formatBps(t.bps)}`,
                aplicar: () => preencher("taxas", bpsToInput(t.bps)),
              }))}
            />
            <Sugestoes
              titulo="Custos por sessão do cadastro"
              itens={sugestoes.custoPorSessao.map((c) => ({
                rotulo: `${c.rotulo}: ${formatBRL(cents(c.centavos))}`,
                aplicar: () => preencher("custoPorSessao", centsToInput(c.centavos)),
              }))}
            />
          </Secao>

          <Secao icone={CalendarRange} titulo="Sua agenda" id="sec-agenda">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field
                label="Dias por semana"
                name="diasPorSemana"
                value={campos.diasPorSemana}
                onChange={set("diasPorSemana")}
                inputMode="numeric"
                error={erros.diasPorSemana}
              />
              <Field
                label="Horas por dia"
                name="horasPorDia"
                value={campos.horasPorDia}
                onChange={set("horasPorDia")}
                inputMode="decimal"
                hint="Ex.: 6 ou 6:30"
                error={erros.horasPorDia}
              />
              <Field
                label="Sessão (min)"
                name="duracaoSessao"
                value={campos.duracaoSessao}
                onChange={set("duracaoSessao")}
                inputMode="numeric"
                error={erros.duracaoSessao}
              />
              <Field
                label="Intervalo (min)"
                name="intervalo"
                value={campos.intervalo}
                onChange={set("intervalo")}
                inputMode="numeric"
                error={erros.intervalo}
              />
              <Field
                label="Semanas no ano"
                name="semanasPorAno"
                value={campos.semanasPorAno}
                onChange={set("semanasPorAno")}
                inputMode="numeric"
                hint="Tire férias e feriados."
                error={erros.semanasPorAno}
              />
              <Field
                label="Ocupação (%)"
                name="ocupacao"
                value={campos.ocupacao}
                onChange={set("ocupacao")}
                inputMode="decimal"
                hint="Horários que viram sessão paga."
                error={erros.ocupacao}
              />
            </div>
          </Secao>
        </div>

        <div className="lg:sticky lg:top-20 lg:col-span-5">
          <Resultado
            resultado={resultado}
            agendaVazia={simulacao?.ok === false}
            temErros={!leitura.ok}
            entrada={leitura.ok ? leitura.entrada : null}
            meta={leitura.ok ? leitura.entrada.metaRendaMensal : null}
          />
          <div className="mt-4 flex justify-center">
            <Button variant="ghost" onClick={recomecar}>
              <RotateCcw aria-hidden className="size-4" />
              {custosDoCadastro ? "Voltar aos meus custos" : "Voltar ao exemplo"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Secao({
  icone: Icone,
  titulo,
  id,
  children,
}: {
  icone: typeof Receipt;
  titulo: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <section aria-labelledby={id} className="space-y-4">
        <h2 id={id} className="flex items-center gap-3 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-surface text-brand shadow-raised-sm">
            <Icone aria-hidden className="size-4" />
          </span>
          {titulo}
        </h2>
        {children}
      </section>
    </Card>
  );
}

/** Atalhos para preencher um campo com um valor do cadastro. */
function Sugestoes({ titulo, itens }: { titulo: string; itens: { rotulo: string; aplicar: () => void }[] }) {
  if (itens.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-ink-muted">{titulo}</p>
      <ul className="flex flex-wrap gap-2">
        {itens.map((s) => (
          <li key={s.rotulo}>
            <button
              type="button"
              onClick={s.aplicar}
              className="min-h-11 rounded-xl bg-surface-raised px-3 text-left text-sm text-brand ring-1 ring-line ring-inset hover:text-brand-strong hover:ring-brand/30"
            >
              Usar {s.rotulo}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Erro({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{children}</p>;
}

function Resultado({
  resultado,
  agendaVazia,
  temErros,
  meta,
  entrada,
}: {
  resultado: ResultadoSimulador | null;
  agendaVazia: boolean;
  temErros: boolean;
  meta: Cents | null;
  entrada: EntradaSimulador | null;
}) {
  const avisos = resultado && entrada ? avisosDoSimulador(entrada, resultado) : [];
  // Só um resumo curto é anunciado a leitores de tela, não o cartão inteiro a cada tecla.
  const anuncio = resultado
    ? `Preço mínimo por sessão: ${formatBRL(resultado.precoMinimo)}.`
    : temErros
      ? "Há campos para corrigir."
      : "";
  return (
    <Card id="resultado" className="scroll-mt-32 space-y-6">
      <h2 className="sr-only">Resultado</h2>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {anuncio}
      </p>
      {temErros && <Erro>Corrija os campos destacados para ver o resultado.</Erro>}
      {agendaVazia && (
        <Erro>Com essa agenda e ocupação não sobra nenhuma sessão no mês. Aumente horas ou ocupação.</Erro>
      )}
      {avisos.length > 0 && (
        <ul aria-label="Confira" className="space-y-2">
          {avisos.map((a) => (
            <li key={a} className="flex gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>{a}</span>
            </li>
          ))}
        </ul>
      )}
      {resultado && meta !== null && <Conteudo r={resultado} meta={meta} />}
    </Card>
  );
}

function Conteudo({ r, meta }: { r: ResultadoSimulador; meta: Cents }) {
  const c = r.composicao;
  const partes = [
    { rotulo: "Sua renda", valor: c.renda, cor: "bg-brand", fill: "fill-brand" },
    { rotulo: "Custos fixos", valor: c.custosFixos, cor: "bg-brand/45", fill: "fill-brand/45" },
    { rotulo: "Imposto", valor: c.imposto, cor: "bg-ink-muted", fill: "fill-ink-muted" },
    { rotulo: "Taxas", valor: c.taxas, cor: "bg-ink-muted/50", fill: "fill-ink-muted/50" },
    { rotulo: "Custo da sessão", valor: c.custoPorSessao, cor: "bg-line", fill: "fill-line" },
  ].filter((p) => p.valor > 0);

  return (
    <>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-ink-muted">Preço mínimo por sessão</p>
        <p className="text-4xl font-bold tracking-tight text-brand tabular-nums">{formatBRL(r.precoMinimo)}</p>
        <p className="text-sm text-ink-muted">
          Paga {formatBRL(r.custosFixosMes)} de custos
          {r.outrasEntradasMes > 0 ? ` (${formatBRL(r.outrasEntradasMes)} deles cobertos por outras entradas)` : ""} e
          entrega {formatBRL(meta)} por mês com {sessoes(r.capacidade.sessoesRealizadasMes)}.
        </p>
      </div>

      {r.precoEquilibrio > 0 && (
        <div className="rounded-xl bg-surface-sunken p-4">
          <p className="text-sm">
            Abaixo de <strong className="tabular-nums">{formatBRL(r.precoEquilibrio)}</strong> você paga para trabalhar:
            é o valor que só cobre os custos.
          </p>
        </div>
      )}

      {c.preco > 0 && (
        <section aria-labelledby="res-composicao" className="space-y-3">
          <h3 id="res-composicao" className="text-sm font-semibold text-ink-muted">
            Para onde vai cada sessão
          </h3>
          {/* SVG com atributos de largura: a CSP com nonce bloqueia style="" vindo do servidor. */}
          <div aria-hidden className="h-3 overflow-hidden rounded-full bg-surface-sunken">
            <svg className="block size-full" viewBox="0 0 1000 12" preserveAspectRatio="none">
              {barras(partes, c.preco).map((b) => (
                <rect key={b.rotulo} x={b.x} width={b.largura} height="12" className={b.fill} />
              ))}
            </svg>
          </div>
          <dl className="space-y-1.5 text-sm">
            {partes.map((p) => (
              <div key={p.rotulo} className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2">
                  <span aria-hidden className={cn("size-2.5 rounded-full", p.cor)} />
                  {p.rotulo}
                </dt>
                <dd className="tabular-nums">{formatBRL(p.valor)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section aria-labelledby="res-agenda" className="space-y-2">
        <h3 id="res-agenda" className="text-sm font-semibold text-ink-muted">
          Capacidade da agenda
        </h3>
        <dl className="grid grid-cols-3 gap-2 text-center">
          <Numero rotulo="por dia" valor={r.capacidade.sessoesPorDia} />
          <Numero rotulo="por semana" valor={r.capacidade.sessoesPorSemana} />
          <Numero rotulo="por mês" valor={r.capacidade.sessoesNaAgendaMes} />
        </dl>
        <p className="text-sm text-ink-muted">
          Cabem {sessoes(r.capacidade.sessoesNaAgendaMes)} por mês. Com a ocupação informada, contamos{" "}
          {sessoes(r.capacidade.sessoesRealizadasMes)} pagas.
        </p>
      </section>

      {r.precoAtual && <PrecoAtual r={r} />}
    </>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="rounded-xl bg-surface px-2 py-3 shadow-raised-sm">
      <dd className="text-xl font-bold tabular-nums">{valor.toLocaleString("pt-BR")}</dd>
      <dt className="text-xs text-ink-muted">{rotulo}</dt>
    </div>
  );
}

function PrecoAtual({ r }: { r: ResultadoSimulador }) {
  const p = r.precoAtual!;
  const capacidade = r.capacidade.sessoesRealizadasMes;
  const renda = p.rendaNaOcupacao;

  let mensagem: string;
  if (p.sessoesParaMeta === null) {
    mensagem = "Com esse preço cada sessão não cobre nem o próprio custo e os impostos.";
  } else if (p.cabeNaAgenda) {
    mensagem = `Você chega na meta com ${sessoes(p.sessoesParaMeta)} por mês, e cabem ${capacidade}.`;
  } else {
    mensagem = `Para chegar na meta seriam ${sessoes(p.sessoesParaMeta)} por mês, mas só cabem ${capacidade}.`;
  }

  return (
    <section
      aria-labelledby="res-atual"
      className={cn("space-y-2 rounded-xl p-4", p.cabeNaAgenda ? "bg-brand-soft" : "bg-danger-soft")}
    >
      <h3 id="res-atual" className="text-sm font-semibold">
        Cobrando {formatBRL(p.preco)} hoje
      </h3>
      <p className={cn("text-sm", !p.cabeNaAgenda && "font-medium text-danger")}>{mensagem}</p>
      <p className="text-sm">
        Na ocupação informada sobram{" "}
        <strong className={cn("tabular-nums", renda < 0 ? "text-danger" : "text-positive")}>
          {renda < 0 ? `− ${formatBRL(cents(-renda))}` : formatBRL(renda)}
        </strong>{" "}
        por mês.
      </p>
      {p.sessoesEquilibrio !== null && (
        <p className="text-xs text-ink-muted">Os custos se pagam a partir de {sessoes(p.sessoesEquilibrio)}.</p>
      )}
    </section>
  );
}

/** Posição e largura (em milésimos) de cada parte da barra de composição. */
function barras<T extends { valor: number }>(partes: T[], total: number) {
  let x = 0;
  return partes.map((p) => {
    const largura = total > 0 ? Math.max(0, (p.valor / total) * 1000) : 0;
    const out = { ...p, x, largura };
    x += largura;
    return out;
  });
}
