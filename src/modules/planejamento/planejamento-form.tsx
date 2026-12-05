"use client";

import {
  CalendarCheck,
  Calculator,
  PiggyBank,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { cents, formatBRL, type Cents } from "@/lib/format/money";
import { formatBps } from "@/lib/format/percent";
import type { Mes } from "@/modules/financeiro/mes";
import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { Field } from "@/ui/field";
import { PageHeader } from "@/ui/page-header";
import { Select } from "@/ui/select";

import {
  camposDoServico,
  lerCampos,
  TIPOS_DE_INVESTIMENTO,
  type CamposPlanejamento,
  type ErrosPlanejamento,
  type ServicoParaPlanejar,
  type TipoDeInvestimento,
} from "./campos";
import { mesDeQuitacao, planejar, type EntradaPlanejamento, type ResultadoPlanejamento } from "./planejamento";

const OUTRO = "";
const PRAZOS = ["3", "6", "12", "24"] as const;

const nomeMes = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: "UTC" });

/** { ano: 2027, mes: 4 } → "abr. de 2027" */
function mesPorExtenso(m: Mes): string {
  return nomeMes.format(new Date(Date.UTC(m.ano, m.mes - 1, 15)));
}

function meses(n: number): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? "mês" : "meses"}`;
}

/** "atendimento" → "1 atendimento", "3 atendimentos"; "pacote" idem. */
function unidades(n: number, unidade: string): string {
  return `${n.toLocaleString("pt-BR")} ${unidade}${n === 1 ? "" : "s"}`;
}

function dicaVolume(s: ServicoParaPlanejar): string {
  const periodo = s.mesesNoPeriodo === 1 ? "Neste mês" : `Nos últimos ${s.mesesNoPeriodo} meses`;
  if (s.volumeNoPeriodo === 0) return `${periodo}: nenhum.`;
  return `${periodo}: ${unidades(s.volumeNoPeriodo, s.unidade === "pacote" ? "vendido" : "marcado")}.`;
}

function sinal(valor: Cents): string {
  return valor < 0 ? `− ${formatBRL(cents(-valor))}` : formatBRL(valor);
}

export function PlanejamentoForm({
  iniciais,
  servicos,
  mesAtual,
  sobraSugerida,
}: {
  iniciais: CamposPlanejamento;
  servicos: ServicoParaPlanejar[];
  /** Mês atual, no fuso do espaço. */
  mesAtual: Mes;
  /** Sobra que veio do Financeiro e de onde ela vem ("a média de 2 meses (nov. a dez.)"). */
  sobraSugerida: { valor: Cents; periodo: string } | null;
}) {
  const [campos, setCampos] = useState<CamposPlanejamento>(iniciais);
  const set =
    <K extends keyof CamposPlanejamento>(campo: K) =>
    (ev: { target: { value: string } }) =>
      setCampos((c) => ({ ...c, [campo]: ev.target.value }));

  const leitura = useMemo(() => lerCampos(campos), [campos]);
  const resultado = useMemo(() => (leitura.ok ? planejar(leitura.entrada) : null), [leitura]);
  const erros: ErrosPlanejamento = leitura.ok ? {} : leitura.erros;

  const servico = servicos.find((s) => s.id === campos.servicoId);
  const unidade = servico?.unidade ?? "atendimento";
  const tipo = TIPOS_DE_INVESTIMENTO[campos.tipo];
  const semValor = campos.valor.trim() === "";

  function escolherServico(id: string) {
    const s = servicos.find((x) => x.id === id);
    setCampos((c) => (s ? { ...c, ...camposDoServico(s) } : { ...c, servicoId: OUTRO }));
  }

  const opcoes = [
    ...servicos.map((s) => ({
      value: s.id,
      label: s.unidade === "pacote" && !/pacote/i.test(s.nome) ? `${s.nome} (pacote)` : s.nome,
    })),
    { value: OUTRO, label: "Outro valor (digitar)" },
  ];

  const resumoTopo = semValor
    ? "Informe o valor"
    : resultado
      ? resultado.comSobra.meses === null
        ? "Não paga"
        : meses(resultado.comSobra.meses)
      : "Confira os campos";

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="space-y-1">
        <PageHeader title="Planejar um investimento" back={{ href: "/financeiro", label: "Financeiro" }} />
        <p className="max-w-prose text-sm text-ink-muted">
          Testes novos, um curso, um equipamento. Veja em quanto tempo a compra se paga e o que mudar no preço ou na
          agenda para pagar no prazo que você quer. Nada aqui é salvo: ajuste à vontade.
        </p>
      </div>

      <div className="sticky top-[4.5rem] z-20 lg:hidden">
        <a
          href="#resultado"
          className="flex min-h-12 items-center justify-between gap-3 rounded-lg bg-brand px-4 py-2 text-on-brand shadow-float"
        >
          <span className="text-xs font-semibold">Com o que sobra hoje · ver caminhos</span>
          <span className="shrink-0 text-lg font-bold tabular-nums">{resumoTopo}</span>
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <Secao icone={ShoppingBag} titulo="O que você vai comprar" id="sec-compra">
            <fieldset>
              <legend className="mb-1.5 block text-sm font-semibold text-ink">Tipo</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(TIPOS_DE_INVESTIMENTO) as TipoDeInvestimento[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={campos.tipo === t}
                    onClick={() => setCampos((c) => ({ ...c, tipo: t }))}
                    className={cn(
                      "min-h-11 rounded-lg px-4 text-sm font-semibold transition-all",
                      campos.tipo === t
                        ? "bg-brand-soft text-brand-strong ring-1 ring-brand/30 ring-inset"
                        : "bg-surface-raised text-ink-muted ring-1 ring-line ring-inset hover:text-ink",
                    )}
                  >
                    {TIPOS_DE_INVESTIMENTO[t].rotulo}
                  </button>
                ))}
              </div>
            </fieldset>
            <Field
              label="Nome (opcional)"
              name="nome"
              value={campos.nome}
              onChange={set("nome")}
              placeholder={tipo.exemplo}
              autoComplete="off"
              maxLength={60}
            />
            <div className="grid grid-cols-[1fr_7rem] gap-4">
              <Field
                label="Quanto custa (R$)"
                name="valor"
                value={campos.valor}
                onChange={set("valor")}
                inputMode="decimal"
                placeholder="Ex.: 4.500,00"
                autoComplete="off"
                error={semValor ? undefined : erros.valor}
              />
              <Field
                label="Parcelas"
                name="parcelas"
                value={campos.parcelas}
                onChange={set("parcelas")}
                inputMode="numeric"
                hint="1 = à vista"
                error={erros.parcelas}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Gasto a cada aplicação (R$)"
                name="custoPorAplicacao"
                value={campos.custoPorAplicacao}
                onChange={set("custoPorAplicacao")}
                inputMode="decimal"
                placeholder="Opcional"
                hint={`${tipo.aplicacao}. Vale para cada vez que o serviço é feito.`}
                error={erros.custoPorAplicacao}
              />
              <Field
                label="Gasto novo por mês (R$)"
                name="custoMensal"
                value={campos.custoMensal}
                onChange={set("custoMensal")}
                inputMode="decimal"
                placeholder="Opcional"
                hint="Ex.: assinatura da plataforma de correção."
                error={erros.custoMensal}
              />
            </div>
          </Secao>

          <Secao icone={Sparkles} titulo="Qual serviço ganha com isso" id="sec-servico">
            {servicos.length === 0 && (
              <p className="text-sm text-ink-muted">
                Você ainda não tem serviços cadastrados. Digite o preço abaixo ou{" "}
                <Link href="/ajustes/servicos" className="font-semibold text-brand underline-offset-4 hover:underline">
                  cadastre seus serviços
                </Link>
                .
              </p>
            )}
            {servicos.length > 0 && (
              <Select
                label="Serviço"
                name="servicoId"
                value={campos.servicoId}
                onChange={(ev) => escolherServico(ev.target.value)}
                options={opcoes}
              />
            )}
            <div className="grid grid-cols-2 gap-4">
              <Field
                label={unidade === "pacote" ? "Preço do pacote (R$)" : "Preço hoje (R$)"}
                name="preco"
                value={campos.preco}
                onChange={set("preco")}
                inputMode="decimal"
                error={erros.preco}
              />
              <Field
                label={unidade === "pacote" ? "Pacotes por mês" : "Atendimentos por mês"}
                name="volume"
                value={campos.volume}
                onChange={set("volume")}
                inputMode="numeric"
                hint={servico ? dicaVolume(servico) : undefined}
                error={erros.volume}
              />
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
                label="Taxa do canal (%)"
                name="taxa"
                value={campos.taxa}
                onChange={set("taxa")}
                inputMode="decimal"
                hint={servico && servico.taxaMediaBp > 0 ? "Média deste serviço no mês." : "Cartão ou plataforma."}
                error={erros.taxa}
              />
            </div>
          </Secao>

          <Secao icone={PiggyBank} titulo="Seu caixa e seu prazo" id="sec-caixa">
            <Field
              label="Quanto sobra por mês (R$)"
              name="sobra"
              value={campos.sobra}
              onChange={set("sobra")}
              inputMode="decimal"
              hint={
                sobraSugerida
                  ? `Pelo Financeiro, ${sobraSugerida.periodo}: ${sinal(sobraSugerida.valor)}. Diminua se quiser usar só uma parte.`
                  : "Entradas menos custos de um mês comum."
              }
              error={erros.sobra}
            />
            <fieldset className="space-y-2">
              <legend className="mb-1.5 block text-sm font-semibold text-ink">Em quanto tempo quer pagar</legend>
              <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_6rem] gap-2">
                {PRAZOS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={campos.prazo === p}
                    onClick={() => setCampos((c) => ({ ...c, prazo: p }))}
                    className={cn(
                      "min-h-11 rounded-lg px-1 text-sm font-semibold transition-all",
                      campos.prazo === p
                        ? "bg-brand text-on-brand shadow-inset"
                        : "bg-surface text-ink-muted ring-1 ring-hairline ring-inset hover:bg-surface-sunken hover:text-ink",
                    )}
                  >
                    {p} m
                  </button>
                ))}
                <label className="sr-only" htmlFor="campo-prazo">
                  Prazo em meses
                </label>
                <input
                  id="campo-prazo"
                  name="prazo"
                  value={campos.prazo}
                  onChange={set("prazo")}
                  inputMode="numeric"
                  aria-invalid={erros.prazo ? true : undefined}
                  aria-describedby={erros.prazo ? "campo-prazo-erro" : undefined}
                  className={cn(
                    "min-h-11 w-full rounded-lg bg-surface-raised px-3 text-center text-base text-ink shadow-inset ring-1 ring-line outline-none ring-inset focus:ring-2 focus:ring-brand/50",
                    erros.prazo && "ring-2 ring-danger",
                  )}
                />
              </div>
              {erros.prazo && (
                <p id="campo-prazo-erro" className="text-xs font-medium text-danger">
                  {erros.prazo}
                </p>
              )}
            </fieldset>
          </Secao>
        </div>

        <div className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:col-span-5">
          <Card id="resultado" className="scroll-mt-32 space-y-5">
            <h2 className="sr-only">Resultado</h2>
            <p className="sr-only" aria-live="polite" aria-atomic="true">
              {resultado?.comSobra.meses ? `Se paga em ${meses(resultado.comSobra.meses)} com o que sobra.` : ""}
            </p>
            {semValor ? (
              <Vazio />
            ) : !leitura.ok || !resultado ? (
              <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
                Corrija os campos destacados para ver o resultado.
              </p>
            ) : (
              <Caminhos
                r={resultado}
                e={leitura.entrada}
                nome={campos.nome.trim() || tipo.rotulo}
                unidade={unidade}
                mesAtual={mesAtual}
              />
            )}
          </Card>

          {resultado && leitura.ok && (
            <Card className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <TrendingUp aria-hidden className="size-4 text-brand" />
                Testar um preço novo
              </h2>
              <Field
                label={unidade === "pacote" ? "Quanto pensa cobrar pelo pacote (R$)" : "Quanto pensa cobrar (R$)"}
                name="novoPreco"
                value={campos.novoPreco}
                onChange={set("novoPreco")}
                inputMode="decimal"
                placeholder={resultado.reajuste.novoPreco ? `Ex.: ${formatBRL(resultado.reajuste.novoPreco)}` : ""}
                error={erros.novoPreco}
              />
              <NovoPreco r={resultado} e={leitura.entrada} mesAtual={mesAtual} />
            </Card>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/financeiro/simulador"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-brand hover:bg-surface-sunken"
            >
              <Calculator aria-hidden className="size-4" />
              Ver se cabe na agenda
            </Link>
            <Button variant="ghost" onClick={() => setCampos(iniciais)}>
              <RotateCcw aria-hidden className="size-4" />
              Recomeçar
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
  icone: typeof ShoppingBag;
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

function Vazio() {
  return (
    <div className="space-y-2 py-2 text-center">
      <p className="font-semibold">Quanto custa o que você quer comprar?</p>
      <p className="text-sm text-ink-muted">
        Digite o valor e mostramos três caminhos: pagar com o que já sobra, reajustar o preço ou atender mais.
      </p>
    </div>
  );
}

function Caminho({
  icone: Icone,
  titulo,
  destaque,
  children,
  tom = "normal",
}: {
  icone: typeof ShoppingBag;
  titulo: string;
  destaque: string;
  children?: ReactNode;
  tom?: "normal" | "alerta";
}) {
  return (
    <section className={cn("space-y-1.5 rounded-xl p-4", tom === "alerta" ? "bg-danger-soft" : "bg-surface-sunken")}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
        <Icone aria-hidden className="size-4 text-brand" />
        {titulo}
      </h3>
      <p
        className={cn("text-2xl font-bold tracking-tight tabular-nums", tom === "alerta" ? "text-danger" : "text-ink")}
      >
        {destaque}
      </p>
      {children && <div className="space-y-1 text-sm">{children}</div>}
    </section>
  );
}

function Caminhos({
  r,
  e,
  nome,
  unidade,
  mesAtual,
}: {
  r: ResultadoPlanejamento;
  e: EntradaPlanejamento;
  nome: string;
  unidade: string;
  mesAtual: Mes;
}) {
  const prazo = meses(e.prazoMeses);
  const s = r.comSobra;
  return (
    <>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-ink-muted">{nome}</p>
        <p className="text-3xl font-bold tracking-tight text-brand tabular-nums">{formatBRL(e.valorTotal)}</p>
        <p className="text-sm text-ink-muted">
          {e.parcelas > 1 ? `Em ${e.parcelas}× de ${formatBRL(r.parcela)}. ` : "À vista. "}
          {r.custoExtraMensal > 0 && `Gastos que vêm junto: ${formatBRL(r.custoExtraMensal)} por mês.`}
        </p>
      </div>

      <Caminho
        icone={CalendarCheck}
        titulo="Só com o que já sobra"
        destaque={s.meses === null ? "Não sobra para isso" : meses(s.meses)}
        tom={s.meses === null ? "alerta" : "normal"}
      >
        {s.meses === null ? (
          <p>
            {r.custoExtraMensal > 0
              ? `Depois dos gastos que vêm junto, sobram ${sinal(s.ganhoMensal)} por mês.`
              : `Hoje sobram ${sinal(s.ganhoMensal)} por mês.`}{" "}
            Veja os caminhos abaixo.
          </p>
        ) : (
          <>
            <p>
              Usando {formatBRL(s.ganhoMensal)} por mês, termina de pagar em{" "}
              <strong>{mesPorExtenso(mesDeQuitacao(mesAtual, s.meses))}</strong>.
            </p>
            {e.parcelas > 1 && !s.parcelaCabe && (
              <p className="font-medium text-danger">
                A parcela de {formatBRL(r.parcela)} é maior do que sobra por mês.
              </p>
            )}
          </>
        )}
      </Caminho>

      <p className="text-sm font-semibold">Para pagar em {prazo}, escolha um caminho:</p>

      {r.reajuste.aumento === null ? (
        <Caminho icone={TrendingUp} titulo="Reajustando o preço" destaque="Sem volume" tom="alerta">
          <p>Sem {unidade}s desse serviço no mês, um reajuste sozinho não paga a compra.</p>
        </Caminho>
      ) : (
        <Caminho
          icone={TrendingUp}
          titulo="Reajustando o preço"
          destaque={`+ ${formatBRL(r.reajuste.aumento)} por ${unidade}`}
        >
          <p>
            De {formatBRL(e.precoUnidade)} para <strong>{formatBRL(r.reajuste.novoPreco!)}</strong> (
            {formatBps(r.reajuste.aumentoBp!)} a mais), mantendo {unidades(e.volumeMensal, unidade)} por mês.
          </p>
        </Caminho>
      )}

      {r.extras.porMes === null ? (
        <Caminho icone={Users} titulo="Atendendo mais" destaque="Não fecha a conta" tom="alerta">
          <p>Com esse preço, imposto e taxa, cada {unidade} a mais não deixa sobra.</p>
        </Caminho>
      ) : (
        <Caminho icone={Users} titulo="Atendendo mais" destaque={`+ ${unidades(r.extras.porMes, unidade)} por mês`}>
          <p>
            De {e.volumeMensal.toLocaleString("pt-BR")} para{" "}
            <strong>{r.extras.totalPorMes!.toLocaleString("pt-BR")}</strong> por mês, ao preço de hoje.
          </p>
        </Caminho>
      )}

      <p className="text-xs text-ink-muted">
        Contas sem juros. Descontamos imposto e taxa de cada {unidade} e os gastos que vêm junto. Pode combinar
        caminhos: um reajuste menor junto com alguns {unidade}s a mais.
      </p>
    </>
  );
}

function NovoPreco({ r, e, mesAtual }: { r: ResultadoPlanejamento; e: EntradaPlanejamento; mesAtual: Mes }) {
  const n = r.comNovoPreco;
  if (!n) {
    return (
      <p className="text-sm text-ink-muted">
        Digite um valor acima de {formatBRL(e.precoUnidade)} para ver em quanto tempo ele paga a compra.
      </p>
    );
  }
  if (n.meses === null) {
    return (
      <p className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
        Cobrando {formatBRL(n.preco)}, o que entra a mais não cobre os gastos que vêm junto.
      </p>
    );
  }
  return (
    <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm">
      Cobrando <strong>{formatBRL(n.preco)}</strong>, entram {formatBRL(n.ganhoMensal)} a mais por mês e a compra se
      paga em <strong>{meses(n.meses)}</strong> ({mesPorExtenso(mesDeQuitacao(mesAtual, n.meses))}).
    </p>
  );
}
