import { cents, centsToInput, parseBRL, type Cents } from "@/lib/format/money";
import { bpsToInput, parsePercentToBps } from "@/lib/format/percent";

import { entradaPlanejamentoSchema, type EntradaPlanejamento } from "./planejamento";

/** Tipos de investimento: só mudam os exemplos e os textos, as contas são as mesmas. */
export const TIPOS_DE_INVESTIMENTO = {
  testes: { rotulo: "Testes", exemplo: "Ex.: WISC-V, BPA-2", aplicacao: "Ex.: folhas de resposta" },
  curso: { rotulo: "Curso", exemplo: "Ex.: formação em TCC", aplicacao: "Ex.: material por paciente" },
  equipamento: { rotulo: "Equipamento", exemplo: "Ex.: notebook, câmera", aplicacao: "Ex.: nada" },
  espaco: { rotulo: "Sala e móveis", exemplo: "Ex.: poltronas, reforma", aplicacao: "Ex.: nada" },
  outro: { rotulo: "Outro", exemplo: "Ex.: site, divulgação", aplicacao: "Ex.: nada" },
} as const;

export type TipoDeInvestimento = keyof typeof TIPOS_DE_INVESTIMENTO;

/** Um serviço do cadastro com os números reais do mês, para preencher a tela. */
export type ServicoParaPlanejar = {
  id: string;
  nome: string;
  /** "pacote" quando a unidade vendida é o pacote inteiro. */
  unidade: "atendimento" | "pacote";
  precoUnidade: number;
  /** Média por mês no período (marcadas, feitas ou vendidas). */
  volumeDoMes: number;
  /** Total no período e quantos meses ele cobre, para a dica da tela. */
  volumeNoPeriodo: number;
  mesesNoPeriodo: number;
  /** Taxa média do canal nesse serviço no mês, em pontos-base (0 sem dados). */
  taxaMediaBp: number;
};

/** O que a pessoa digita, sempre como texto. */
export type CamposPlanejamento = {
  tipo: TipoDeInvestimento;
  nome: string;
  valor: string;
  parcelas: string;
  custoPorAplicacao: string;
  custoMensal: string;
  servicoId: string;
  preco: string;
  volume: string;
  imposto: string;
  taxa: string;
  sobra: string;
  prazo: string;
  novoPreco: string;
};

export type ErrosPlanejamento = Partial<Record<keyof CamposPlanejamento, string>>;

/** Mesmo exemplo de imposto do simulador (Simples Nacional). */
export const IMPOSTO_PADRAO = "6";

export function camposDoServico(
  s: ServicoParaPlanejar,
): Pick<CamposPlanejamento, "servicoId" | "preco" | "volume" | "taxa"> {
  return {
    servicoId: s.id,
    preco: centsToInput(s.precoUnidade),
    volume: String(s.volumeDoMes),
    taxa: bpsToInput(s.taxaMediaBp),
  };
}

/** Escolhe o serviço que começa selecionado: o mais feito no mês; empate, o mais caro. */
export function servicoInicial(servicos: readonly ServicoParaPlanejar[]): ServicoParaPlanejar | undefined {
  return [...servicos].sort((a, b) => b.volumeDoMes - a.volumeDoMes || b.precoUnidade - a.precoUnidade)[0];
}

export function camposIniciais(servicos: readonly ServicoParaPlanejar[], sobraDoMes: Cents | null): CamposPlanejamento {
  const s = servicoInicial(servicos);
  return {
    tipo: "testes",
    nome: "",
    valor: "",
    parcelas: "1",
    custoPorAplicacao: "",
    custoMensal: "",
    servicoId: s?.id ?? "",
    preco: s ? centsToInput(s.precoUnidade) : "",
    volume: s ? String(s.volumeDoMes) : "",
    imposto: IMPOSTO_PADRAO,
    taxa: s ? bpsToInput(s.taxaMediaBp) : "0",
    sobra: sobraDoMes === null ? "" : centsToInput(sobraDoMes),
    prazo: "6",
    novoPreco: "",
  };
}

function dinheiro(valor: string, vazio: Cents | null = null): Cents | null {
  return valor.trim() === "" ? vazio : parseBRL(valor);
}

function inteiro(valor: string): number | null {
  return /^\d{1,4}$/.test(valor.trim()) ? Number(valor.trim()) : null;
}

/** Converte os textos numa entrada válida, ou em mensagens por campo. A palavra final é do Zod. */
export function lerCampos(
  c: CamposPlanejamento,
): { ok: true; entrada: EntradaPlanejamento } | { ok: false; erros: ErrosPlanejamento } {
  const erros: ErrosPlanejamento = {};
  const exigir = <T>(campo: keyof CamposPlanejamento, valor: T | null, msg: string): T => {
    if (valor === null) erros[campo] = msg;
    return valor as T;
  };

  const imposto = exigir("imposto", parsePercentToBps(c.imposto || "0"), "Percentual inválido. Ex.: 6");
  const taxa = exigir("taxa", parsePercentToBps(c.taxa || "0"), "Percentual inválido. Ex.: 2,9");
  const novoPreco = dinheiro(c.novoPreco);
  if (c.novoPreco.trim() !== "" && novoPreco === null) erros.novoPreco = "Valor inválido. Ex.: 2.400,00";

  const bruta = {
    valorTotal: exigir("valor", dinheiro(c.valor, cents(0)), "Valor inválido. Ex.: 4.500,00"),
    parcelas: exigir("parcelas", inteiro(c.parcelas || "1"), "Use um número inteiro."),
    custoPorAplicacao: exigir(
      "custoPorAplicacao",
      dinheiro(c.custoPorAplicacao, cents(0)),
      "Valor inválido. Ex.: 35,00",
    ),
    custoMensal: exigir("custoMensal", dinheiro(c.custoMensal, cents(0)), "Valor inválido. Ex.: 89,90"),
    precoUnidade: exigir("preco", dinheiro(c.preco, cents(0)), "Valor inválido. Ex.: 220,00"),
    volumeMensal: exigir("volume", inteiro(c.volume || "0"), "Use um número inteiro."),
    deducoesBp: (imposto ?? 0) + (taxa ?? 0),
    sobraMensal: exigir("sobra", dinheiro(c.sobra, cents(0)), "Valor inválido. Ex.: 1.500,00"),
    prazoMeses: exigir("prazo", inteiro(c.prazo), "Use um número inteiro."),
    ...(novoPreco !== null && novoPreco > 0 ? { novoPreco } : {}),
  };

  if (Object.keys(erros).length > 0) return { ok: false, erros };

  const r = entradaPlanejamentoSchema.safeParse(bruta);
  if (!r.success) {
    const mapa: Record<string, keyof CamposPlanejamento> = {
      valorTotal: "valor",
      precoUnidade: "preco",
      volumeMensal: "volume",
      deducoesBp: "taxa",
      sobraMensal: "sobra",
      prazoMeses: "prazo",
    };
    for (const issue of r.error.issues) {
      const chave = String(issue.path[0] ?? "");
      const campo = mapa[chave] ?? (chave as keyof CamposPlanejamento);
      erros[campo] ??= issue.message;
    }
    return { ok: false, erros };
  }
  return { ok: true, entrada: r.data as EntradaPlanejamento };
}
