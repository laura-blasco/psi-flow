import { cents, centsToInput, parseBRL, type Cents } from "@/lib/format/money";
import { parsePercentToBps } from "@/lib/format/percent";

import { entradaSimuladorSchema, type CustoFixo, type EntradaSimulador } from "./simulador";

/** O que a pessoa digita na tela, sempre como texto. */
export type CamposSimulador = {
  /** `origem` marca as linhas que vieram do cadastro (consultórios e custos gerais). */
  custos: { id: string; rotulo: string; valor: string; origem?: CustoFixo["origem"] }[];
  meta: string;
  imposto: string;
  taxas: string;
  custoPorSessao: string;
  diasPorSemana: string;
  horasPorDia: string;
  duracaoSessao: string;
  intervalo: string;
  semanasPorAno: string;
  ocupacao: string;
  precoAtual: string;
  /** Sublocação e outras entradas fixas por mês (abatem os custos). */
  outrasEntradas: string;
};

export type ErrosCampos = Partial<Record<keyof CamposSimulador | `custo-${string}`, string>>;

export const CAMPOS_INICIAIS: CamposSimulador = {
  custos: [
    { id: "aluguel", rotulo: "Aluguel do consultório", valor: "1.200,00" },
    { id: "supervisao", rotulo: "Supervisão e terapia pessoal", valor: "400,00" },
    { id: "outros", rotulo: "CRP, contador e sistemas", valor: "250,00" },
  ],
  meta: "6.000,00",
  imposto: "6",
  taxas: "0",
  custoPorSessao: "0,00",
  diasPorSemana: "5",
  horasPorDia: "6",
  duracaoSessao: "50",
  intervalo: "10",
  semanasPorAno: "46",
  ocupacao: "75",
  precoAtual: "",
  outrasEntradas: "",
};

/**
 * Campos iniciais com os custos reais do cadastro no lugar do exemplo.
 * Sem nada cadastrado, mantém o exemplo para a pessoa ver como funciona.
 */
export function camposComCustos(linhas: readonly CustoFixo[], outrasEntradas: Cents = cents(0)): CamposSimulador {
  const outras = outrasEntradas > 0 ? centsToInput(outrasEntradas) : "";
  if (linhas.length === 0) return { ...CAMPOS_INICIAIS, outrasEntradas: outras };
  return {
    ...CAMPOS_INICIAIS,
    outrasEntradas: outras,
    custos: linhas.map((l, i) => ({
      id: l.origem.tipo === "consultorio" ? `consultorio-${l.origem.consultorioId}` : `cadastro-${l.origem.tipo}-${i}`,
      rotulo: l.rotulo,
      valor: centsToInput(l.valorMensal),
      origem: l.origem,
    })),
  };
}

function dinheiro(valor: string, vazio: Cents | null = null): Cents | null {
  return valor.trim() === "" ? vazio : parseBRL(valor);
}

function inteiro(valor: string): number | null {
  return /^\d{1,4}$/.test(valor.trim()) ? Number(valor.trim()) : null;
}

/** Aceita "6", "6,5" ou "6:30" (horas e minutos) e devolve minutos. */
export function parseHoras(valor: string): number | null {
  const v = valor.trim();
  const hm = /^(\d{1,2}):([0-5]\d)$/.exec(v);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2]);
  const dec = /^(\d{1,2})(?:[,.](\d{1,2}))?$/.exec(v);
  if (!dec) return null;
  const frac = (dec[2] ?? "").padEnd(2, "0");
  return Number(dec[1]) * 60 + Math.round((Number(frac) * 60) / 100);
}

/**
 * Converte os textos da tela numa entrada válida do simulador, ou em mensagens por campo.
 * A validação final é sempre a do schema Zod do módulo.
 */
export function lerCampos(
  c: CamposSimulador,
): { ok: true; entrada: EntradaSimulador } | { ok: false; erros: ErrosCampos } {
  const erros: ErrosCampos = {};
  const exigir = <T>(campo: keyof ErrosCampos, valor: T | null, msg: string): T => {
    if (valor === null) erros[campo] = msg;
    return valor as T;
  };

  const custosFixos: CustoFixo[] = c.custos
    .filter((item) => item.rotulo.trim() !== "" || item.valor.trim() !== "")
    .map((item) => ({
      rotulo: item.rotulo.trim() || "Custo sem nome",
      valorMensal: exigir(`custo-${item.id}`, dinheiro(item.valor, cents(0)), "Valor inválido. Ex.: 1.200,00"),
      origem: item.origem ?? { tipo: "manual" },
    }));

  const precoAtual = dinheiro(c.precoAtual);
  if (c.precoAtual.trim() !== "" && precoAtual === null) erros.precoAtual = "Valor inválido. Ex.: 150,00";

  const outrasEntradas = dinheiro(c.outrasEntradas, cents(0));
  if (outrasEntradas === null) erros.outrasEntradas = "Valor inválido. Ex.: 800,00";

  const bruta = {
    custosFixos,
    metaRendaMensal: exigir("meta", dinheiro(c.meta, cents(0)), "Valor inválido. Ex.: 6.000,00"),
    impostoBp: exigir("imposto", parsePercentToBps(c.imposto || "0"), "Percentual inválido. Ex.: 6 ou 6,5"),
    taxasBp: exigir("taxas", parsePercentToBps(c.taxas || "0"), "Percentual inválido. Ex.: 2,9"),
    custoPorSessao: exigir("custoPorSessao", dinheiro(c.custoPorSessao, cents(0)), "Valor inválido. Ex.: 25,00"),
    diasPorSemana: exigir("diasPorSemana", inteiro(c.diasPorSemana), "Use um número inteiro."),
    minutosPorDia: exigir("horasPorDia", parseHoras(c.horasPorDia), "Ex.: 6, 6,5 ou 6:30"),
    duracaoSessaoMin: exigir("duracaoSessao", inteiro(c.duracaoSessao), "Minutos, ex.: 50"),
    intervaloMin: exigir("intervalo", inteiro(c.intervalo || "0"), "Minutos, ex.: 10"),
    semanasPorAno: exigir("semanasPorAno", inteiro(c.semanasPorAno), "Use um número inteiro."),
    ocupacaoBp: exigir("ocupacao", parsePercentToBps(c.ocupacao), "Percentual inválido. Ex.: 75"),
    ...(precoAtual !== null && precoAtual > 0 ? { precoAtual } : {}),
    ...(outrasEntradas !== null && outrasEntradas > 0 ? { outrasEntradasMensais: outrasEntradas } : {}),
  };

  if (Object.keys(erros).length > 0) return { ok: false, erros };

  const r = entradaSimuladorSchema.safeParse(bruta);
  if (!r.success) {
    const mapa: Record<string, keyof CamposSimulador> = {
      metaRendaMensal: "meta",
      impostoBp: "imposto",
      taxasBp: "taxas",
      minutosPorDia: "horasPorDia",
      duracaoSessaoMin: "duracaoSessao",
      intervaloMin: "intervalo",
      ocupacaoBp: "ocupacao",
      outrasEntradasMensais: "outrasEntradas",
    };
    for (const issue of r.error.issues) {
      const chave = String(issue.path[0] ?? "");
      const campo = chave === "custosFixos" ? "custos" : (mapa[chave] ?? (chave as keyof CamposSimulador));
      erros[campo] ??= issue.message;
    }
    return { ok: false, erros };
  }
  return { ok: true, entrada: bruta };
}
