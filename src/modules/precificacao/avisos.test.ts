import { describe, expect, it } from "vitest";

import { cents } from "@/lib/format/money";

import { avisosDoSimulador } from "./avisos";
import { simular, type EntradaSimulador } from "./simulador";

const base: EntradaSimulador = {
  custosFixos: [{ rotulo: "Aluguel", valorMensal: cents(150000), origem: { tipo: "manual" } }],
  metaRendaMensal: cents(600000),
  impostoBp: 600,
  taxasBp: 0,
  custoPorSessao: cents(0),
  diasPorSemana: 5,
  minutosPorDia: 360,
  duracaoSessaoMin: 50,
  intervaloMin: 10,
  semanasPorAno: 46,
  ocupacaoBp: 7500,
};

function avisos(patch: Partial<EntradaSimulador>) {
  const e = { ...base, ...patch };
  const r = simular(e);
  if (!r.ok) throw new Error("sem resultado");
  return avisosDoSimulador(e, r.resultado);
}

describe("avisos de plausibilidade", () => {
  it("cenário comum não gera aviso", () => {
    expect(avisos({})).toEqual([]);
  });

  it.each<[string, Partial<EntradaSimulador>, RegExp]>([
    ["deduções altas", { impostoBp: 2500, taxasBp: 800 }, /33%/],
    ["dia longo", { minutosPorDia: 13 * 60 }, /12 horas/],
    ["muitas sessões", { minutosPorDia: 12 * 60, intervaloMin: 0, duracaoSessaoMin: 45 }, /16 sessões por dia/],
    ["sem férias", { semanasPorAno: 52 }, /férias/],
    ["ocupação total", { ocupacaoBp: 10000 }, /100%/],
    ["preço abaixo do custo", { precoAtual: cents(1000) }, /não paga nem os custos/],
  ])("%s", (_, patch, msg) => {
    expect(avisos(patch).some((a) => msg.test(a))).toBe(true);
  });

  it("preço atual acima do equilíbrio não avisa", () => {
    expect(avisos({ precoAtual: cents(15000) })).toEqual([]);
  });
});
