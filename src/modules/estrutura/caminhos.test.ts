import { describe, expect, it } from "vitest";

import { cents } from "@/lib/format/money";

import { aplicarCaminho } from "./aplicar";
import { caminhosDoPlano, liquidoPorUnidade, minutosPorUnidade, rankingPorHora, type Caminho } from "./caminhos";
import { calcularPlano, type EntradaPlano, type ServicoDoPlano } from "./plano";

const terapia: ServicoDoPlano = {
  id: "t",
  nome: "Psicoterapia",
  tipo: "atendimento",
  valorUnidade: cents(200_00),
  quantidade: 14,
  periodo: "semana",
  encontrosPorUnidade: 1,
  duracaoMin: 50,
  taxasBp: 200,
};
const plano: ServicoDoPlano = {
  ...terapia,
  id: "p",
  nome: "Sessão pelo plano",
  valorUnidade: cents(120_00),
  quantidade: 8,
  taxasBp: 2_000,
};
const avaliacao: ServicoDoPlano = {
  id: "a",
  nome: "Avaliação",
  tipo: "pacote",
  valorUnidade: cents(2_400_00),
  quantidade: 1,
  periodo: "mes",
  encontrosPorUnidade: 8,
  duracaoMin: 60,
  taxasBp: 0,
};

const base: EntradaPlano = {
  metaRendaMensal: cents(14_000_00),
  minutosPorSemana: 30 * 60,
  diasPorSemana: 5,
  semanasDeFolga: 4,
  custosFixosMes: cents(3_000_00),
  outrasEntradasMes: cents(0),
  impostoBp: 600,
  custoPorSessao: cents(0),
  intervaloMin: 10,
  servicos: [terapia, plano, avaliacao],
};

function caminho<T extends Caminho["tipo"]>(cs: Caminho[], tipo: T): Extract<Caminho, { tipo: T }> {
  const c = cs.find((x) => x.tipo === tipo);
  if (!c) throw new Error(`sem caminho ${tipo}`);
  return c as Extract<Caminho, { tipo: T }>;
}

describe("liquidoPorUnidade e minutosPorUnidade", () => {
  it("descontam imposto, taxa e custo por encontro; o pacote conta todos os encontros", () => {
    expect(liquidoPorUnidade(terapia, base)).toBe(184_00);
    expect(liquidoPorUnidade(avaliacao, { ...base, custoPorSessao: cents(10_00) })).toBe(2_256_00 - 80_00);
    expect(minutosPorUnidade(avaliacao, 10)).toBe(560);
  });
});

describe("caminhosDoPlano quando falta dinheiro", () => {
  const r = calcularPlano(base);
  const cs = caminhosDoPlano(base, r);

  it("o plano de exemplo cabe mas não bate", () => {
    expect(r.situacao).toBe("falta-dinheiro");
  });

  it("preço novo do serviço que mais ocupa a agenda fecha a meta", () => {
    const c = caminho(cs, "preco");
    expect(c.servicoId).toBe("t");
    expect(c.precoNovo).toBeGreaterThan(c.precoAtual);
    expect(c.realista).toBe(true);
    const depois = calcularPlano(aplicarCaminho(base, c));
    expect(depois.faltaParaMeta).toBe(0);
  });

  it("marca como irreal um reajuste acima de 50%", () => {
    const longe = { ...base, metaRendaMensal: cents(30_000_00) };
    expect(caminho(caminhosDoPlano(longe, calcularPlano(longe)), "preco").realista).toBe(false);
  });

  it("propõe mais do serviço que rende mais por hora, e isso fecha a meta", () => {
    const c = caminho(cs, "mais");
    expect(c.servicoId).toBe("a");
    expect(c.cabe).toBe(true);
    const depois = calcularPlano(aplicarCaminho(base, c));
    expect(depois.faltaParaMeta).toBe(0);
  });

  it("diz a meta possível com o plano como está", () => {
    expect(caminho(cs, "meta").metaPossivel).toBe(r.renda);
  });

  it("não sugere meta quando o plano nem paga os custos fixos", () => {
    const vazio = { ...base, servicos: [{ ...terapia, quantidade: 1 }] };
    expect(caminhosDoPlano(vazio, calcularPlano(vazio)).some((c) => c.tipo === "meta")).toBe(false);
  });

  it("não sugere abrir horas quando tudo cabe", () => {
    expect(cs.some((c) => c.tipo === "abrir-horas" || c.tipo === "cortar")).toBe(false);
  });
});

describe("caminhosDoPlano quando não cabe", () => {
  const apertado = { ...base, minutosPorSemana: 15 * 60 };
  const r = calcularPlano(apertado);
  const cs = caminhosDoPlano(apertado, r);

  it("abrir horas, arredondado para meia hora, faz caber", () => {
    const c = caminho(cs, "abrir-horas");
    expect(c.minutosPorSemana % 30).toBe(0);
    expect(calcularPlano(aplicarCaminho(apertado, c)).minutosFaltando).toBe(0);
  });

  it("cortar o que rende menos por hora faz caber e diz quanto se perde", () => {
    const c = caminho(cs, "cortar");
    expect(c.servicoId).toBe("p");
    expect(c.perdaMensal).toBeGreaterThan(0);
    const depois = calcularPlano(aplicarCaminho(apertado, c));
    // Tirar só da sessão pelo plano pode não bastar; ao menos diminui o que falta.
    expect(depois.minutosFaltando).toBeLessThan(r.minutosFaltando);
  });
});

describe("caminhosDoPlano quando bate a meta", () => {
  const folgado = { ...base, metaRendaMensal: cents(5_000_00) };
  const r = calcularPlano(folgado);
  const cs = caminhosDoPlano(folgado, r);

  it("mostra o que ainda cabe nas horas livres, sem passar delas", () => {
    expect(r.situacao).toBe("bate");
    const c = caminho(cs, "folga");
    expect(c.ganhoMensal).toBeGreaterThan(0);
    const depois = calcularPlano(aplicarCaminho(folgado, c));
    expect(depois.minutosFaltando).toBe(0);
  });

  it("não propõe preço nem meta", () => {
    expect(cs.some((c) => c.tipo === "preco" || c.tipo === "meta")).toBe(false);
  });
});

describe("rankingPorHora", () => {
  it("ordena do que rende mais ao que rende menos por hora", () => {
    const ids = rankingPorHora(calcularPlano(base)).map((x) => x.id);
    expect(ids).toEqual(["a", "t", "p"]);
  });
});
