import { describe, expect, it } from "vitest";

import { cents } from "@/lib/format/money";

import {
  CAMPOS_INICIAIS,
  camposComCustos,
  camposComServicos,
  lerCampos,
  outroDoServico,
  outroEmBranco,
  parseHoras,
  type CamposSimulador,
  type ServicoDoSimulador,
} from "./campos";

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

describe("serviços na tela", () => {
  const servicos: ServicoDoSimulador[] = [
    {
      id: "p",
      nome: "Psicoterapia",
      tipo: "session",
      unidade: "atendimento",
      precoUnidade: 20000,
      volumeDoMes: 40,
      taxaMediaBp: 0,
      duracaoMin: 50,
      encontrosPorUnidade: 1,
    },
    {
      id: "a",
      nome: "Avaliação",
      tipo: "session",
      unidade: "pacote",
      precoUnidade: 240000,
      volumeDoMes: 1,
      taxaMediaBp: 350,
      duracaoMin: 60,
      encontrosPorUnidade: 6,
    },
    {
      id: "s",
      nome: "Sala",
      tipo: "room_rental",
      unidade: "atendimento",
      precoUnidade: 5000,
      volumeDoMes: 0,
      taxaMediaBp: 0,
      duracaoMin: 60,
      encontrosPorUnidade: 1,
    },
  ];

  it("o atendimento avulso mais feito vira o principal; os outros com movimento entram com a média", () => {
    const c = camposComServicos(CAMPOS_INICIAIS, servicos);
    expect(c.servicoPrincipal).toBe("Psicoterapia");
    expect(c.duracaoSessao).toBe("50");
    expect(c.precoAtual).toBe("200,00");
    expect(c.outros).toHaveLength(1);
    expect(c.outros[0]).toMatchObject({ nome: "Avaliação", tipo: "pacote", valor: "2.400,00", quantidade: "1" });
    expect(c.outros[0]).toMatchObject({ encontros: "6", duracao: "60", taxa: "3,5", servicoId: "a" });
  });

  it("sem serviços cadastrados, mantém o exemplo", () => {
    expect(camposComServicos(CAMPOS_INICIAIS, [])).toEqual(CAMPOS_INICIAIS);
  });

  it("sublocação do cadastro entra como sublocação", () => {
    expect(outroDoServico(servicos[2]!, "x", 4)).toMatchObject({ tipo: "sublocacao", quantidade: "4" });
  });

  it("lê os outros serviços, convertendo semana em mês e ignorando linhas vazias", () => {
    const r = ler({
      semanasPorAno: "48",
      sessoesPrevistas: "20",
      outros: [
        {
          ...outroEmBranco("a"),
          nome: "Avaliação",
          tipo: "pacote",
          valor: "2.400,00",
          quantidade: "2",
          encontros: "5",
        },
        { ...outroEmBranco("b"), nome: "Grupo", valor: "80", quantidade: "3", periodo: "semana" },
        { ...outroEmBranco("c"), nome: "Sala", tipo: "sublocacao", quantidade: "4", duracao: "" },
        outroEmBranco("vazio"),
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.entrada.sessoesPrevistasSemana).toBe(20);
    expect(r.entrada.outrosServicos).toHaveLength(3);
    expect(r.entrada.outrosServicos?.[0]).toMatchObject({
      valorUnidade: 240000,
      unidadesMes: 2,
      encontrosPorUnidade: 5,
    });
    expect(r.entrada.outrosServicos?.[1]).toMatchObject({ unidadesMes: 12, encontrosPorUnidade: 1 });
    expect(r.entrada.outrosServicos?.[2]).toMatchObject({ tipo: "sublocacao", duracaoMin: 0 });
  });

  it("aponta o erro na linha e no campo certos", () => {
    const r = ler({
      outros: [{ ...outroEmBranco("a"), nome: "X", valor: "abc", quantidade: "2", duracao: "5", taxa: "100" }],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erros["outro-a-valor"]).toBeDefined();
    expect(r.erros["outro-a-duracao"]).toBe("Entre 10 e 600 minutos.");
    expect(r.erros["outro-a-taxa"]).toBe("Abaixo de 100%.");
  });

  it("sessões previstas inválidas apontam o campo", () => {
    const r = ler({ sessoesPrevistas: "dez" });
    expect(!r.ok && r.erros.sessoesPrevistas).toBe("Use um número inteiro.");
  });
});
