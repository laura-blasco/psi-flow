import { describe, expect, it } from "vitest";

import { CAMPOS_INICIAIS, lerCampos, parseHoras, type CamposSimulador } from "./campos";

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
