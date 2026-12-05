"use client";

import {
  CalendarRange,
  Layers,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Target,
  Trash2,
  TriangleAlert,
  Wallet,
} from "lucide-react";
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
import { Segmented } from "@/ui/segmented";
import { Select } from "@/ui/select";

import { avisosDoSimulador } from "./avisos";
import {
  CAMPOS_INICIAIS,
  lerCampos,
  outroDoServico,
  outroEmBranco,
  outroPreenchido,
  servicoPrincipalDoCadastro,
  type CampoOutroServico,
  type CamposSimulador,
  type ErrosCampos,
  type ServicoDoSimulador,
} from "./campos";
import {
  MAX_OUTROS_SERVICOS,
  simular,
  somarCustos,
  type AgendaDoMes,
  type EntradaSimulador,
  type ErroSimulador,
  type ResultadoOutroServico,
  type ResultadoSimulador,
  type TipoOutroServico,
} from "./simulador";

/** Mesmo limite do schema do módulo. */
const MAX_CUSTOS = 50;
const ID_ADICIONAR = "simulador-adicionar-custo";
const ID_ADICIONAR_SERVICO = "simulador-adicionar-servico";

const TIPOS: { value: TipoOutroServico; label: string }[] = [
  { value: "atendimento", label: "Avulso" },
  { value: "pacote", label: "Pacote" },
  { value: "sublocacao", label: "Sublocação" },
];

const ROTULO_VALOR: Record<TipoOutroServico, string> = {
  atendimento: "Valor do atendimento (R$)",
  pacote: "Valor do pacote (R$)",
  sublocacao: "Valor da locação (R$)",
};

const ROTULO_QUANTIDADE: Record<TipoOutroServico, string> = {
  atendimento: "Atendimentos",
  pacote: "Pacotes vendidos",
  sublocacao: "Locações",
};

const PERIODOS = [
  { value: "mes", label: "mês" },
  { value: "semana", label: "semana" },
];

function horas(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

/** "≈ 9 por mês · deixa R$ 1.230,00 · usa 7 h 30 da agenda". */
function resumoDoOutro(r: ResultadoOutroServico): string {
  const partes = [`${r.unidadesMes.toLocaleString("pt-BR")} por mês`];
  partes.push(r.liquido < 0 ? `fica em − ${formatBRL(cents(-r.liquido))}` : `deixa ${formatBRL(r.liquido)}`);
  if (r.minutosMes > 0) partes.push(`usa ${horas(r.minutosMes)} da agenda`);
  return partes.join(" · ");
}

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
  servicos = [],
}: {
  iniciais?: CamposSimulador;
  /** Os custos iniciais vieram do cadastro de consultórios (e não do exemplo). */
  custosDoCadastro?: boolean;
  sugestoes?: SugestoesDoSimulador;
  /** Serviços do cadastro, com a média dos últimos meses, para adicionar à simulação. */
  servicos?: ServicoDoSimulador[];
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

  function alterarOutro<K extends keyof CampoOutroServico>(id: string, campo: K, valor: CampoOutroServico[K]) {
    setCampos((c) => ({ ...c, outros: c.outros.map((o) => (o.id === id ? { ...o, [campo]: valor } : o)) }));
  }

  function adicionarOutro(servico?: ServicoDoSimulador) {
    const id = `${novoId}-s${contador}`;
    setContador((n) => n + 1);
    const linha = servico ? outroDoServico(servico, id, Math.max(1, servico.volumeDoMes)) : outroEmBranco(id);
    setCampos((c) => ({ ...c, outros: [...c.outros, linha] }));
    focoPendente.current = servico ? `campo-outro-quantidade-${id}` : `campo-outro-nome-${id}`;
  }

  function removerOutro(id: string) {
    const i = campos.outros.findIndex((o) => o.id === id);
    const vizinho = campos.outros[i + 1] ?? campos.outros[i - 1];
    setCampos((c) => ({ ...c, outros: c.outros.filter((o) => o.id !== id) }));
    focoPendente.current = vizinho ? `campo-outro-nome-${vizinho.id}` : ID_ADICIONAR_SERVICO;
  }

  function recomecar() {
    setCampos(iniciais);
  }

  const preencher = (campo: "taxas" | "custoPorSessao", valor: string) => setCampos((c) => ({ ...c, [campo]: valor }));

  const limiteCustos = campos.custos.length >= MAX_CUSTOS;
  const limiteOutros = campos.outros.length >= MAX_OUTROS_SERVICOS;
  // Resultado de cada linha preenchida, na mesma ordem em que o simulador as recebe.
  const preenchidos = campos.outros.filter(outroPreenchido);
  const resultadoDoOutro = (o: CampoOutroServico) => resultado?.outrosServicos?.itens[preenchidos.indexOf(o)];
  // Atalhos: serviços do cadastro que ainda não estão na simulação (o principal fica de fora).
  const principalDoCadastro = servicoPrincipalDoCadastro(servicos);
  const naSimulacao = new Set(campos.outros.map((o) => o.servicoId));
  const paraAdicionar = servicos.filter((s) => s.id !== principalDoCadastro?.id && !naSimulacao.has(s.id));
  const nomePrincipal = campos.servicoPrincipal.trim() || "sessão";
  // Média semanal do principal do cadastro, para sugerir nas sessões previstas.
  const semanas = Number(campos.semanasPorAno) || 46;
  const mediaPrincipalSemana =
    principalDoCadastro && principalDoCadastro.volumeDoMes > 0
      ? Math.max(1, Math.round((principalDoCadastro.volumeDoMes * 12) / semanas))
      : null;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="space-y-1">
        <PageHeader title="Simulador de hora clínica" back={{ href: "/financeiro", label: "Financeiro" }} />
        <p className="max-w-prose text-sm text-ink-muted">
          Comece pela meta e monte o plano: serviços, quantidades e agenda. A tela mostra o preço que leva até a meta, o
          que cabe nas suas horas e o que falta. Nada aqui é salvo: ajuste à vontade.
        </p>
      </div>

      {/* Resumo fixo no celular, para ver o efeito de cada campo enquanto digita. */}
      <div className="sticky top-[4.5rem] z-20 lg:hidden">
        <a
          href="#resultado"
          className="flex min-h-12 items-center justify-between rounded-lg bg-brand px-4 py-2 text-on-brand shadow-float"
        >
          <span className="min-w-0 truncate text-xs font-semibold">Preço mínimo · {nomePrincipal}</span>
          <span className="text-lg font-bold tabular-nums">
            {resultado ? formatBRL(resultado.precoMinimo) : leitura.ok ? "—" : "Confira os campos"}
          </span>
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <Secao icone={Target} titulo="1. Sua meta" id="sec-meta">
            <Field
              label="Quanto quer ganhar por mês (R$)"
              name="meta"
              value={campos.meta}
              onChange={set("meta")}
              inputMode="decimal"
              hint="Já livre de custos e impostos."
              error={erros.meta}
            />
          </Secao>

          <Secao icone={Layers} titulo="2. Seus serviços" id="sec-servicos">
            <p className="text-sm text-ink-muted">
              É do serviço principal o preço mínimo que calculamos. Some outros serviços, como avaliação, pacotes ou
              sublocação, com o valor e quantos faz: eles ajudam na meta e usam horas da agenda.
              {servicos.length > 0 ? " Trouxemos os do seu cadastro com a média dos últimos meses." : ""}
            </p>
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <Field
                label="Serviço principal"
                name="servicoPrincipal"
                value={campos.servicoPrincipal}
                onChange={set("servicoPrincipal")}
                placeholder="Ex.: psicoterapia"
                autoComplete="off"
                maxLength={80}
                error={erros.servicoPrincipal}
              />
              <Field
                label="Sessão (min)"
                name="duracaoSessao"
                value={campos.duracaoSessao}
                onChange={set("duracaoSessao")}
                inputMode="numeric"
                error={erros.duracaoSessao}
              />
            </div>
            <Field
              label={`Quanto cobra hoje por ${nomePrincipal.toLocaleLowerCase("pt-BR")} (R$)`}
              name="precoAtual"
              value={campos.precoAtual}
              onChange={set("precoAtual")}
              inputMode="decimal"
              placeholder="Opcional"
              hint="Para ver se o plano chega na meta com os preços de hoje."
              error={erros.precoAtual}
            />
            <Field
              label={`Sessões de ${nomePrincipal.toLocaleLowerCase("pt-BR")} por semana`}
              name="sessoesPrevistas"
              value={campos.sessoesPrevistas}
              onChange={set("sessoesPrevistas")}
              inputMode="numeric"
              placeholder="Todo o resto da agenda"
              hint="Quantas pretende marcar. Vazio: usa todo horário que sobrar."
              error={erros.sessoesPrevistas}
            />
            {mediaPrincipalSemana !== null && campos.sessoesPrevistas.trim() !== String(mediaPrincipalSemana) && (
              <Sugestoes
                titulo="Nos últimos meses"
                itens={[
                  {
                    rotulo: `a média: ${mediaPrincipalSemana} por semana`,
                    aplicar: () => setCampos((c) => ({ ...c, sessoesPrevistas: String(mediaPrincipalSemana) })),
                  },
                ]}
              />
            )}

            {campos.outros.length > 0 && (
              <ul className="space-y-4" aria-label="Outros serviços">
                {campos.outros.map((o, i) => (
                  <OutroServicoItem
                    key={o.id}
                    item={o}
                    numero={i + 2}
                    erros={erros}
                    resultado={resultadoDoOutro(o)}
                    alterar={(campo, valor) => alterarOutro(o.id, campo, valor)}
                    remover={() => removerOutro(o.id)}
                  />
                ))}
              </ul>
            )}
            {erros.outros && <Erro>{erros.outros}</Erro>}
            <Button
              id={ID_ADICIONAR_SERVICO}
              variant="soft"
              onClick={() => adicionarOutro()}
              disabled={limiteOutros}
              aria-describedby={limiteOutros ? "simulador-limite-servicos" : undefined}
            >
              <Plus aria-hidden className="size-4" />
              Adicionar serviço
            </Button>
            {limiteOutros ? (
              <p id="simulador-limite-servicos" className="text-xs text-ink-muted">
                Limite de {MAX_OUTROS_SERVICOS} serviços na simulação.
              </p>
            ) : (
              <Sugestoes
                titulo="Do seu cadastro"
                verbo="Adicionar"
                itens={paraAdicionar.map((s) => ({ rotulo: s.nome, aplicar: () => adicionarOutro(s) }))}
              />
            )}
          </Secao>

          <Secao icone={CalendarRange} titulo="3. Sua agenda" id="sec-agenda">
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

          <Secao icone={Receipt} titulo="4. Custos fixos do mês" id="sec-custos">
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
                      "flex size-11 items-center justify-center rounded-lg text-ink-muted hover:text-ink",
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

          <Secao icone={Wallet} titulo="5. Impostos e taxas" id="sec-impostos">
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
        </div>

        <div className="lg:sticky lg:top-20 lg:col-span-5">
          <Resultado
            resultado={resultado}
            erro={simulacao && !simulacao.ok ? simulacao.erro : null}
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

/** Atalhos para preencher um campo com um valor do cadastro. */
function Sugestoes({
  titulo,
  itens,
  verbo = "Usar",
}: {
  titulo: string;
  itens: { rotulo: string; aplicar: () => void }[];
  verbo?: string;
}) {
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
              className="min-h-11 rounded-lg bg-surface-raised px-3 text-left text-sm text-brand ring-1 ring-line ring-inset hover:text-brand-strong hover:ring-brand/30"
            >
              {verbo} {s.rotulo}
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
  erro,
  temErros,
  meta,
  entrada,
}: {
  resultado: ResultadoSimulador | null;
  erro: ErroSimulador | null;
  temErros: boolean;
  meta: Cents | null;
  entrada: EntradaSimulador | null;
}) {
  const avisos = resultado && entrada ? avisosDoSimulador(entrada, resultado) : [];
  // Só um resumo curto é anunciado a leitores de tela, não o cartão inteiro a cada tecla.
  const anuncio = resultado
    ? `Preço mínimo por sessão: ${formatBRL(resultado.precoMinimo)}.${
        resultado.agenda.minutosFaltando > 0 ? ` Faltam ${horas(resultado.agenda.minutosFaltando)} de agenda.` : ""
      }`
    : temErros
      ? "Há campos para corrigir."
      : erro
        ? "O plano não cabe na agenda."
        : "";
  return (
    <Card id="resultado" className="scroll-mt-32 space-y-6">
      <h2 className="sr-only">Resultado</h2>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {anuncio}
      </p>
      {temErros && <Erro>Corrija os campos destacados para ver o resultado.</Erro>}
      {erro?.tipo === "agenda-vazia" && (
        <Erro>Com essa agenda e ocupação não sobra nenhuma sessão no mês. Aumente horas ou ocupação.</Erro>
      )}
      {erro?.tipo === "sem-horario-para-principal" && (
        <>
          <Erro>
            Os outros serviços ocupam toda a agenda e não sobra horário para{" "}
            {entrada?.nomePrincipal?.toLocaleLowerCase("pt-BR") ?? "o serviço principal"}. Diminua as quantidades ou
            aumente as horas.
          </Erro>
          <AgendaDoMesBloco agenda={erro.agenda} nomePrincipal={entrada?.nomePrincipal ?? "Sessão"} />
        </>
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
  const nome = r.nomePrincipal.toLocaleLowerCase("pt-BR");
  const n = r.capacidade.sessoesRealizadasMes;

  return (
    <>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-ink-muted">Para chegar na meta de {formatBRL(meta)} por mês</p>
        <p className="text-4xl font-bold tracking-tight text-brand tabular-nums">{formatBRL(r.precoMinimo)}</p>
        <p className="text-sm text-ink-muted">
          é o menor preço por sessão de {nome}. Paga {formatBRL(r.custosFixosMes)} de custos
          {r.outrasEntradasMes > 0 ? ` (${formatBRL(r.outrasEntradasMes)} cobertos por outras entradas)` : ""} com{" "}
          {sessoes(n)} pagas por mês
          {r.outrosServicos ? ` e o que os outros serviços deixam (${formatBRL(r.outrosServicos.liquido)})` : ""}.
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

      <AgendaDoMesBloco agenda={r.agenda} nomePrincipal={r.nomePrincipal} n={n} />

      {r.outrosServicos && <OutrosBloco r={r} />}

      {r.precoAtual && <PlanoHoje r={r} meta={meta} />}

      {c.preco > 0 && (
        <section aria-labelledby="res-composicao" className="space-y-3">
          <h3 id="res-composicao" className="text-sm font-semibold text-ink-muted">
            Para onde vai cada sessão de {nome}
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
    </>
  );
}

/** Horas do mês: o que cada coisa ocupa, o que sobra e, se não couber, quanto falta e o que cabe. */
function AgendaDoMesBloco({ agenda: a, nomePrincipal, n }: { agenda: AgendaDoMes; nomePrincipal: string; n?: number }) {
  const nome = nomePrincipal.toLocaleLowerCase("pt-BR");
  const conflito = a.minutosFaltando > 0;
  const partes = [
    { rotulo: "Outros serviços", valor: a.minutosOutrosServicos, cor: "bg-brand/45", fill: "fill-brand/45" },
    { rotulo: nomePrincipal, valor: a.minutosPrincipal, cor: "bg-brand", fill: "fill-brand" },
    { rotulo: "Livre", valor: a.minutosLivres, cor: "bg-line", fill: "fill-line" },
  ].filter((p) => p.valor > 0);
  const total = Math.max(a.minutosNaAgenda, a.minutosOutrosServicos + a.minutosPrincipal);
  const previstasNaoCabem = a.previstasMes !== undefined && a.previstasMes > a.horariosLivresParaPrincipal;
  const outrosNaoCabem = a.minutosOutrosServicos > a.minutosNaAgenda;

  return (
    <section aria-labelledby="res-agenda" className="space-y-3">
      <h3 id="res-agenda" className="text-sm font-semibold text-ink-muted">
        Sua agenda no mês
      </h3>
      <p className="text-sm">
        <strong className="tabular-nums">{horas(a.minutosNaAgenda)}</strong> disponíveis
        {a.minutosOutrosServicos > 0 && (
          <>
            {" "}
            · outros serviços usam <strong className="tabular-nums">{horas(a.minutosOutrosServicos)}</strong>
          </>
        )}
        {a.minutosPrincipal > 0 && (
          <>
            {" "}
            · {nome} usa <strong className="tabular-nums">{horas(a.minutosPrincipal)}</strong>
          </>
        )}
      </p>
      <div aria-hidden className="h-3 overflow-hidden rounded-full bg-surface-sunken">
        <svg className="block size-full" viewBox="0 0 1000 12" preserveAspectRatio="none">
          {barras(partes, total).map((b) => (
            <rect key={b.rotulo} x={b.x} width={b.largura} height="12" className={b.fill} />
          ))}
        </svg>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
        {partes.map((p) => (
          <li key={p.rotulo} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2.5 rounded-full", p.cor)} />
            {p.rotulo}: {horas(p.valor)}
          </li>
        ))}
      </ul>

      {conflito ? (
        <div className="space-y-2 rounded-xl bg-danger-soft p-4 text-sm text-danger">
          <p className="flex gap-2 font-semibold">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            Não cabe: faltam {horas(a.minutosFaltando)} de agenda por mês.
          </p>
          {previstasNaoCabem && !outrosNaoCabem && (
            <p>
              As {sessoes(a.previstasMes!)} de {nome} previstas no mês não cabem: depois dos outros serviços sobram{" "}
              {a.horariosLivresParaPrincipal} horários. Calculamos com os que cabem.
            </p>
          )}
          <p className="font-semibold">O que cabe, mantendo o resto:</p>
          <ul className="list-disc space-y-1 pl-5">
            {a.previstasMes !== undefined && (
              <li>
                até {a.maxPrevistasSemana.toLocaleString("pt-BR")} {a.maxPrevistasSemana === 1 ? "sessão" : "sessões"}{" "}
                de {nome} por semana
              </li>
            )}
            {a.cabe
              .filter((c) => c.maxUnidades > 0 && c.maxUnidades < c.unidadesMes)
              .map((c) => (
                <li key={c.nome}>
                  {c.nome}: até {c.maxUnidades.toLocaleString("pt-BR")} por mês (hoje {c.unidadesMes})
                </li>
              ))}
            <li>ou mais horas por dia, mais dias por semana ou sessões mais curtas</li>
          </ul>
        </div>
      ) : (
        n !== undefined && (
          <p className="text-sm text-ink-muted">
            {a.previstasMes === undefined
              ? `Depois dos outros serviços cabem ${sessoes(a.horariosLivresParaPrincipal)} de ${nome} por mês. Com a ocupação informada, contamos ${n} pagas.`
              : `Cabem até ${a.maxPrevistasSemana} por semana de ${nome}. Com a ocupação informada, das ${a.previstasMes} previstas no mês contamos ${n} pagas.`}
            {a.minutosLivres > 0 ? ` Sobram ${horas(a.minutosLivres)} livres.` : ""}
          </p>
        )
      )}
    </section>
  );
}

function OutrosBloco({ r }: { r: ResultadoSimulador }) {
  const o = r.outrosServicos!;
  return (
    <section aria-labelledby="res-outros" className="space-y-2">
      <h3 id="res-outros" className="text-sm font-semibold text-ink-muted">
        Outros serviços no mês
      </h3>
      <dl className="space-y-1.5 text-sm">
        {o.itens.map((i, idx) => (
          <div key={`${i.nome}-${idx}`} className="flex items-start justify-between gap-3">
            <dt className="min-w-0">
              {i.nome}
              <span className="block text-xs text-ink-muted">
                {i.unidadesMes.toLocaleString("pt-BR")} por mês · fatura {formatBRL(i.faturamento)}
                {i.encontrosMes > 0 ? ` · ${i.encontrosMes} ${i.encontrosMes === 1 ? "encontro" : "encontros"}` : ""}
              </span>
            </dt>
            <dd className={cn("shrink-0 tabular-nums", i.liquido < 0 && "text-danger")}>{sinal(i.liquido)}</dd>
          </div>
        ))}
      </dl>
      <p className="flex justify-between gap-3 border-t border-line pt-2 text-sm font-semibold">
        <span>Deixam por mês</span>
        <span className="tabular-nums">{sinal(o.liquido)}</span>
      </p>
      <p className="text-xs text-ink-muted">Já sem imposto, taxas e o custo por sessão de cada encontro.</p>
    </section>
  );
}

/** O plano com os preços de hoje: quanto entrega, quanto falta para a meta e se cabe na agenda. */
function PlanoHoje({ r, meta }: { r: ResultadoSimulador; meta: Cents }) {
  const p = r.precoAtual!;
  const nome = r.nomePrincipal.toLocaleLowerCase("pt-BR");
  const n = r.capacidade.sessoesRealizadasMes;
  const renda = p.rendaNaOcupacao;
  const falta = cents(meta - renda);
  const chega = falta <= 0;

  let mensagem: string;
  if (p.sessoesParaMeta === null) {
    mensagem = `Com esse preço cada sessão de ${nome} não cobre nem o próprio custo e os impostos.`;
  } else if (p.cabeNaAgenda) {
    mensagem = `A meta vem com ${sessoes(p.sessoesParaMeta)} de ${nome} por mês, e o plano tem ${n}.`;
  } else {
    const aMais = p.sessoesParaMeta - n;
    mensagem = `Seriam ${sessoes(p.sessoesParaMeta)} de ${nome} por mês: ${aMais} a mais do que o plano tem, cerca de ${horas(aMais * r.agenda.minutosPorHorario)} de agenda.`;
  }

  return (
    <section
      aria-labelledby="res-atual"
      className={cn("space-y-2 rounded-xl p-4", chega ? "bg-brand-soft" : "bg-danger-soft")}
    >
      <h3 id="res-atual" className="text-sm font-semibold">
        Seu plano cobrando {formatBRL(p.preco)} hoje
      </h3>
      <p className="text-sm">
        Entrega{" "}
        <strong className={cn("tabular-nums", renda < 0 ? "text-danger" : "text-positive")}>{sinal(renda)}</strong> por
        mês.{" "}
        {chega ? (
          <>
            Passa da meta em <strong className="tabular-nums">{formatBRL(cents(-falta))}</strong>.
          </>
        ) : (
          <strong className="text-danger">Faltam {formatBRL(falta)} para a meta.</strong>
        )}
      </p>
      <p className={cn("text-sm", !p.cabeNaAgenda && "font-medium text-danger")}>{mensagem}</p>
      {!chega && <p className="text-sm">Ou ajuste o preço para {formatBRL(r.precoMinimo)}.</p>}
      {p.sessoesEquilibrio !== null && (
        <p className="text-xs text-ink-muted">Os custos se pagam a partir de {sessoes(p.sessoesEquilibrio)}.</p>
      )}
    </section>
  );
}

function sinal(valor: Cents): string {
  return valor < 0 ? `− ${formatBRL(cents(-valor))}` : formatBRL(valor);
}

/** Um outro serviço na simulação: tipo, valor, quantidade, duração, encontros e taxa. */
function OutroServicoItem({
  item: o,
  numero,
  erros,
  resultado,
  alterar,
  remover,
}: {
  item: CampoOutroServico;
  numero: number;
  erros: ErrosCampos;
  resultado: ResultadoOutroServico | undefined;
  alterar: <K extends keyof CampoOutroServico>(campo: K, valor: CampoOutroServico[K]) => void;
  remover: () => void;
}) {
  const erro = (campo: "valor" | "quantidade" | "duracao" | "encontros" | "taxa") => erros[`outro-${o.id}-${campo}`];
  return (
    <li className="space-y-3 rounded-lg bg-surface-sunken p-4">
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <Field
          label={`Serviço ${numero}${o.servicoId ? " · do cadastro" : ""}`}
          name={`outro-nome-${o.id}`}
          value={o.nome}
          placeholder="Ex.: avaliação neuropsicológica"
          autoComplete="off"
          maxLength={80}
          onChange={(ev) => alterar("nome", ev.target.value)}
        />
        <button
          type="button"
          onClick={remover}
          aria-label={`Remover ${o.nome || `serviço ${numero}`}`}
          className="flex size-11 items-center justify-center rounded-lg text-ink-muted hover:text-ink"
        >
          <Trash2 aria-hidden className="size-5" />
        </button>
      </div>
      <Segmented legend="Como cobra" value={o.tipo} onChange={(v) => alterar("tipo", v)} options={TIPOS} />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={ROTULO_VALOR[o.tipo]}
          name={`outro-valor-${o.id}`}
          value={o.valor}
          inputMode="decimal"
          placeholder="0,00"
          autoComplete="off"
          error={erro("valor")}
          onChange={(ev) => alterar("valor", ev.target.value)}
          className="col-span-2 sm:col-span-1"
        />
        <Field
          label="Taxa (%)"
          name={`outro-taxa-${o.id}`}
          value={o.taxa}
          inputMode="decimal"
          autoComplete="off"
          error={erro("taxa")}
          onChange={(ev) => alterar("taxa", ev.target.value)}
          className="col-span-2 sm:col-span-1"
        />
        <Field
          label={ROTULO_QUANTIDADE[o.tipo]}
          name={`outro-quantidade-${o.id}`}
          value={o.quantidade}
          inputMode="numeric"
          placeholder="0"
          autoComplete="off"
          error={erro("quantidade")}
          onChange={(ev) => alterar("quantidade", ev.target.value)}
        />
        <Select
          label="Por"
          name={`outro-periodo-${o.id}`}
          value={o.periodo}
          options={PERIODOS}
          onChange={(ev) => alterar("periodo", ev.target.value === "semana" ? "semana" : "mes")}
        />
        {o.tipo !== "sublocacao" && (
          <Field
            label="Cada encontro (min)"
            name={`outro-duracao-${o.id}`}
            value={o.duracao}
            inputMode="numeric"
            autoComplete="off"
            error={erro("duracao")}
            onChange={(ev) => alterar("duracao", ev.target.value)}
          />
        )}
        {o.tipo === "pacote" && (
          <Field
            label="Encontros no pacote"
            name={`outro-encontros-${o.id}`}
            value={o.encontros}
            inputMode="numeric"
            autoComplete="off"
            error={erro("encontros")}
            onChange={(ev) => alterar("encontros", ev.target.value)}
          />
        )}
      </div>
      {o.tipo === "sublocacao" && (
        <p className="text-xs text-ink-muted">Sublocação não usa a sua agenda: só entra no dinheiro do mês.</p>
      )}
      {resultado && (
        <p className={cn("text-sm", resultado.liquido < 0 ? "text-danger" : "text-ink-muted")}>
          {resumoDoOutro(resultado)}
        </p>
      )}
    </li>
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
