import { describe, expect, it } from "vitest";

import { cents } from "@/lib/format/money";

import { CAMPOS_INICIAIS, camposComCustos, lerCampos, parseHoras, type CamposSimulador } from "./campos";

const ler = (patch: Partial<CamposSimulador>) => lerCampos({ ...CAMPOS_INICIAIS, ...patch });

describe("leitura dos campos da tela", () => {
  it("os valores iniciais são válidos", () => {
    const r = ler({});
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.entrada.custosFixos.map((c) => c.valorMensal)).toEqual([120000, 40000, 25000]);
    expect(r.entrada.metaRendaMensal).toBe(600000);
    expect(r.entrada.impostoBp).toBe(600);
    expect(r.entrada.minutosPorDia).toBe(360);
    expect(r.entrada.ocupacaoBp).toBe(7500);
    expect(r.entrada.precoAtual).toBeUndefined();
  });

  it.each([
    ["6", 360],
    ["6,5", 390],
    ["6.25", 375],
    ["6:30", 390],
    ["0:50", 50],
    ["abc", null],
    ["6:75", null],
    ["", null],
  ])("horas %j viram %j minutos", (entrada, esperado) => {
    expect(parseHoras(entrada)).toBe(esperado);
  });

  it("ignora linhas de custo vazias e nomeia as sem rótulo", () => {
    const r = ler({
      custos: [
        { id: "a", rotulo: "", valor: "" },
        { id: "b", rotulo: "", valor: "100" },
      ],
    });
    expect(r.ok && r.entrada.custosFixos).toEqual([
      { rotulo: "Custo sem nome", valorMensal: 10000, origem: { tipo: "manual" } },
    ]);
  });

  it("aponta o erro no custo certo", () => {
    const r = ler({ custos: [{ id: "x", rotulo: "Sala", valor: "12,345" }] });
    expect(r.ok === false && r.erros["custo-x"]).toBeTruthy();
  });

  it("aceita preço atual e campos opcionais vazios", () => {
    const r = ler({ precoAtual: "150", taxas: "", intervalo: "" });
    expect(r.ok && r.entrada.precoAtual).toBe(15000);
    expect(r.ok && r.entrada.taxasBp).toBe(0);
    expect(r.ok && r.entrada.intervaloMin).toBe(0);
  });

  it.each<[Partial<CamposSimulador>, keyof CamposSimulador]>([
    [{ meta: "muito" }, "meta"],
    [{ imposto: "120" }, "imposto"],
    [{ precoAtual: "1,2,3" }, "precoAtual"],
    [{ diasPorSemana: "2,5" }, "diasPorSemana"],
    [{ diasPorSemana: "9" }, "diasPorSemana"],
    [{ imposto: "60", taxas: "40" }, "taxas"],
    [{ horasPorDia: "0:30" }, "duracaoSessao"],
    [{ ocupacao: "0" }, "ocupacao"],
  ])("recusa %j no campo %s", (patch, campo) => {
    const r = ler(patch);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.erros[campo]).toBeTruthy();
  });
});

describe("custos vindos do cadastro", () => {
  it("sem cadastro, mantém o exemplo", () => {
    expect(camposComCustos([])).toEqual(CAMPOS_INICIAIS);
    expect(camposComCustos([], cents(80000)).outrasEntradas).toBe("800,00");
  });

  it("troca o exemplo pelos custos reais e preserva a origem até a entrada", () => {
    const campos = camposComCustos([
      { rotulo: "Sala Centro", valorMensal: cents(150000), origem: { tipo: "consultorio", consultorioId: "c1" } },
      { rotulo: "Custos gerais", valorMensal: cents(30050), origem: { tipo: "gerais" } },
    ]);
    expect(campos.custos.map((c) => [c.rotulo, c.valor])).toEqual([
      ["Sala Centro", "1.500,00"],
      ["Custos gerais", "300,50"],
    ]);
    const r = lerCampos(campos);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.entrada.custosFixos).toEqual([
      { rotulo: "Sala Centro", valorMensal: 150000, origem: { tipo: "consultorio", consultorioId: "c1" } },
      { rotulo: "Custos gerais", valorMensal: 30050, origem: { tipo: "gerais" } },
    ]);
  });
});
