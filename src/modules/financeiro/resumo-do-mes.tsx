import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { cents, formatBRL, type Cents } from "@/lib/format/money";
import { Card } from "@/ui/card";
import { cn } from "@/ui/cn";
import { Disclosure } from "@/ui/disclosure";

import type { CustosPrevistos } from "./custos";
import type { EntradasDoMes, OrigemDaEntrada } from "./entradas";
import { mesParaTexto, rotuloDoMes, somarMeses, type Mes } from "./mes";
import type { ResumoDoMes } from "./resumo";

/** Entrada = atendimento, sublocação, pacote vendido ou entrada avulsa (cada um é um lançamento). */
const entradasTxt = (n: number) => `${n.toLocaleString("pt-BR")} ${n === 1 ? "entrada" : "entradas"}`;
/** "1 entrada feita", "2 entradas feitas": o adjetivo concorda com a quantidade. */
const entradasCom = (n: number, singular: string, plural: string) => `${entradasTxt(n)} ${n === 1 ? singular : plural}`;

const ORIGENS: { chave: OrigemDaEntrada; rotulo: string }[] = [
  { chave: "atendimentos", rotulo: "Atendimentos" },
  { chave: "pacotes", rotulo: "Pacotes vendidos" },
  { chave: "sublocacao", rotulo: "Sublocação de sala" },
  { chave: "avulsos", rotulo: "Entradas avulsas" },
];

/** Valor com sinal: negativos em laranja de alerta (bordô é a marca, não erro); zero em cinza, nunca verde. */
function Saldo({ valor, className }: { valor: Cents; className?: string }) {
  const negativo = valor < 0;
  return (
    <span
      className={cn(
        "tabular-nums",
        negativo ? "text-danger" : valor === 0 ? "text-ink-muted" : "text-positive",
        className,
      )}
    >
      {negativo ? `− ${formatBRL(cents(-valor))}` : formatBRL(valor)}
    </span>
  );
}

export function NavegacaoDoMes({ mes, atual, base = "/financeiro" }: { mes: Mes; atual: Mes; base?: string }) {
  const anterior = somarMeses(mes, -1);
  const proximo = somarMeses(mes, 1);
  const ehAtual = mes.ano === atual.ano && mes.mes === atual.mes;
  const seta =
    "flex size-11 items-center justify-center rounded-lg border border-hairline bg-surface text-brand shadow-raised-sm hover:bg-surface-raised";
  return (
    <nav aria-label="Escolher mês" className="flex items-center gap-2">
      <Link href={`${base}?mes=${mesParaTexto(anterior)}`} className={seta} aria-label={rotuloDoMes(anterior)}>
        <ChevronLeft aria-hidden className="size-5" />
      </Link>
      <div className="min-w-0 flex-1 text-center">
        <p aria-current="date" className="font-semibold first-letter:uppercase">
          {rotuloDoMes(mes)}
        </p>
        {!ehAtual && (
          <Link
            href={base}
            className="inline-flex min-h-11 items-center text-xs font-medium text-brand underline-offset-4 hover:underline"
          >
            Voltar para este mês
          </Link>
        )}
      </div>
      <Link href={`${base}?mes=${mesParaTexto(proximo)}`} className={seta} aria-label={rotuloDoMes(proximo)}>
        <ChevronRight aria-hidden className="size-5" />
      </Link>
    </nav>
  );
}

export function CartaoResumo({
  resumo,
  temEntradas,
  saidasAvulsas = cents(0),
}: {
  resumo: ResumoDoMes;
  temEntradas: boolean;
  /** Parte dos custos do mês que veio de saídas avulsas. */
  saidasAvulsas?: Cents;
}) {
  return (
    <Card className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-ink-muted">Sobra prevista no mês</h2>
        <p className="text-4xl font-bold tracking-tight">
          <Saldo valor={resumo.sobraPrevista} />
        </p>
        <p className="text-xs text-ink-muted">Entradas previstas menos custos, antes de impostos.</p>
      </div>
      <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
        <Linha rotulo="Entradas previstas" valor={temEntradas ? formatBRL(resumo.entradasPrevistas) : "—"} />
        <Linha rotulo="Custos do mês" valor={formatBRL(resumo.custos)} />
        <Linha rotulo="Já recebido" valor={temEntradas ? formatBRL(resumo.recebido) : "—"} />
      </dl>
      {saidasAvulsas > 0 && (
        <p className="text-xs text-ink-muted">Os custos do mês incluem {formatBRL(saidasAvulsas)} de saídas avulsas.</p>
      )}
    </Card>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-sunken px-3 py-2 sm:block">
      <dt className="text-xs text-ink-muted">{rotulo}</dt>
      <dd className="font-semibold whitespace-nowrap tabular-nums">{valor}</dd>
    </div>
  );
}

export function CartaoEntradas({ entradas }: { entradas: EntradasDoMes | null }) {
  return (
    <Card className="space-y-4">
      <section aria-labelledby="titulo-entradas" className="space-y-4">
        <h2 id="titulo-entradas" className="font-semibold">
          Entradas
        </h2>
        {entradas === null ? (
          <p className="text-sm text-ink-muted">
            As entradas aparecem aqui assim que você marcar atendimentos na{" "}
            <Link
              href="/agenda"
              className="-my-3 inline-block py-3 font-semibold text-brand underline-offset-4 hover:underline"
            >
              agenda
            </Link>
            .
          </p>
        ) : (
          <>
            <dl className="space-y-3 text-sm">
              <Entrada
                rotulo="Previsto"
                detalhe={entradasCom(entradas.previsto.quantidade, "agendada ou feita", "agendadas ou feitas")}
                valor={entradas.previsto.liquido}
                bruto={entradas.previsto.bruto}
              />
              <Entrada
                rotulo="Realizado"
                detalhe={entradasCom(entradas.realizado.quantidade, "feita", "feitas")}
                valor={entradas.realizado.liquido}
                bruto={entradas.realizado.bruto}
              />
              <Entrada rotulo="Recebido" detalhe="Marcado como pago neste mês" valor={entradas.recebido.liquido} />
              <Entrada
                rotulo="A receber"
                detalhe={entradasCom(
                  entradas.aReceber.quantidade,
                  "feita e ainda não paga",
                  "feitas e ainda não pagas",
                )}
                valor={entradas.aReceber.liquido}
              />
            </dl>
            {ORIGENS.some((o) => o.chave !== "atendimentos" && entradas.previstoPorOrigem[o.chave] > 0) && (
              <section aria-labelledby="titulo-origem" className="space-y-2 rounded-xl bg-surface p-3 shadow-inset">
                <h3 id="titulo-origem" className="text-xs font-semibold text-ink-muted">
                  De onde vem o previsto
                </h3>
                <dl className="space-y-1 text-sm">
                  {ORIGENS.filter((o) => entradas.previstoPorOrigem[o.chave] > 0).map((o) => (
                    <div key={o.chave} className="flex justify-between gap-3">
                      <dt>{o.rotulo}</dt>
                      <dd className="font-semibold tabular-nums">{formatBRL(entradas.previstoPorOrigem[o.chave])}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {(entradas.sessoesDePacote > 0 ||
              entradas.previsto.taxas > 0 ||
              entradas.faltas > 0 ||
              entradas.cancelados > 0) && (
              <ul className="space-y-1 text-xs text-ink-muted">
                {entradas.sessoesDePacote > 0 && (
                  <li>
                    {entradas.sessoesDePacote}{" "}
                    {entradas.sessoesDePacote === 1 ? "atendimento de pacote" : "atendimentos de pacote"} no mês (o
                    valor entra uma vez, na venda do pacote).
                  </li>
                )}
                {entradas.previsto.taxas > 0 && (
                  <li>Taxas de canais previstas: {formatBRL(entradas.previsto.taxas)} (já descontadas acima).</li>
                )}
                {entradas.faltas > 0 && (
                  <li>
                    {entradas.faltas} {entradas.faltas === 1 ? "falta" : "faltas"} no mês. Faltas só entram se forem
                    pagas.
                  </li>
                )}
                {entradas.cancelados > 0 && (
                  <li>
                    {entradas.cancelados} {entradas.cancelados === 1 ? "cancelamento" : "cancelamentos"}.
                  </li>
                )}
              </ul>
            )}
          </>
        )}
      </section>
    </Card>
  );
}

function Entrada({ rotulo, detalhe, valor, bruto }: { rotulo: string; detalhe: string; valor: Cents; bruto?: Cents }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt>
        <span className="block font-medium">{rotulo}</span>
        <span className="block text-xs text-ink-muted">{detalhe}</span>
      </dt>
      <dd className="text-right">
        <span className="block font-semibold tabular-nums">{formatBRL(valor)}</span>
        {bruto !== undefined && bruto !== valor && (
          <span className="block text-xs text-ink-muted tabular-nums">bruto {formatBRL(bruto)}</span>
        )}
      </dd>
    </div>
  );
}

export function PorConsultorio({
  resumo,
  custos,
  temEntradas,
}: {
  resumo: ResumoDoMes;
  custos: CustosPrevistos;
  temEntradas: boolean;
}) {
  const itensDe = (id: string | null) => custos.porConsultorio.find((o) => o.consultorioId === id)?.itens ?? [];
  return (
    <section aria-labelledby="titulo-por-consultorio" className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <h2 id="titulo-por-consultorio" className="text-sm font-semibold text-ink-muted">
          Por consultório
        </h2>
        <Link
          href="/ajustes/consultorios"
          className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
        >
          Editar custos
        </Link>
      </div>
      {resumo.porConsultorio.length === 0 && (
        <Card>
          <p className="text-sm text-ink-muted">Nenhum consultório ativo.</p>
        </Card>
      )}
      <ul className="space-y-3">
        {resumo.porConsultorio.map((o) => {
          const itens = itensDe(o.consultorioId);
          return (
            <li key={o.consultorioId ?? "sem"}>
              <Disclosure
                summary={
                  <span className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{o.nome}</span>
                      <span className="block text-xs text-ink-muted">
                        Custos {formatBRL(o.custos)}
                        {temEntradas && <> · entradas {formatBRL(o.entradasPrevistas)}</>}
                      </span>
                    </span>
                    {temEntradas ? (
                      <Saldo valor={o.resultado} className="shrink-0 font-semibold" />
                    ) : (
                      <span className="shrink-0 font-semibold tabular-nums">{formatBRL(o.custos)}</span>
                    )}
                  </span>
                }
              >
                <ListaDeCustos itens={itens} vazio="Sem custos cadastrados para este consultório." />
              </Disclosure>
            </li>
          );
        })}
        <li>
          <Disclosure
            summary={
              <span className="flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block font-semibold">Custos gerais</span>
                  <span className="block text-xs text-ink-muted">CRP, contador, software, supervisão</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatBRL(custos.gerais.total)}</span>
              </span>
            }
          >
            <ListaDeCustos itens={custos.gerais.itens} vazio="Nenhum custo geral cadastrado." />
          </Disclosure>
        </li>
      </ul>
    </section>
  );
}

function ListaDeCustos({ itens, vazio }: { itens: CustosPrevistos["gerais"]["itens"]; vazio: string }) {
  if (itens.length === 0) return <p className="text-sm text-ink-muted">{vazio}</p>;
  return (
    <dl className="space-y-1.5 text-sm">
      {itens.map((i) => (
        <div key={i.id} className="flex items-center justify-between gap-3">
          <dt className="min-w-0 truncate">{i.descricao}</dt>
          <dd className="shrink-0 tabular-nums">{formatBRL(i.valorMensal)}</dd>
        </div>
      ))}
    </dl>
  );
}
