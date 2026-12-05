import { describe, expect, it } from "vitest";

import { cents } from "@/lib/format/money";
import { calcularOutrosServicos, simular } from "@/modules/precificacao/simulador";

import { duracaoDeReferencia, servicoParaPlano } from "./campos";
import {
  calcularPlano,
  capacidadeDasHoras,
  entradaPlanoSchema,
  minutosNaAgendaDoMes,
  type EntradaPlano,
  type ServicoDoPlano,
} from "./plano";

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

const sublocacao: ServicoDoPlano = {
  id: "s",
  nome: "Sublocação",
  tipo: "sublocacao",
  valorUnidade: cents(600_00),
  quantidade: 1,
  periodo: "mes",
  encontrosPorUnidade: 1,
  duracaoMin: 0,
  taxasBp: 0,
};

const base: EntradaPlano = {
  metaRendaMensal: cents(8_000_00),
  minutosPorSemana: 30 * 60,
  diasPorSemana: 5,
  semanasDeFolga: 4,
  custosFixosMes: cents(3_000_00),
  outrasEntradasMes: cents(0),
  impostoBp: 600,
  custoPorSessao: cents(0),
  intervaloMin: 10,
  servicos: [terapia, avaliacao, sublocacao],
};

describe("capacidadeDasHoras", () => {
  it("traduz horas por semana em atendimentos por dia, semana e mês", () => {
    // 30 h em 5 dias = 6 h/dia; sessões de 50 + 10: 6 por dia, 30 por semana, 30·48/12 = 120 no mês.
    expect(capacidadeDasHoras(base, 50)).toEqual({ porDia: 6, porSemana: 30, porMes: 120 });
  });

  it("aproveita que a última sessão do dia não precisa de intervalo", () => {
    // 5h50 por dia cabem 6 sessões de 50 com 10 de intervalo entre elas (6·50 + 5·10 = 350).
    expect(capacidadeDasHoras({ ...base, minutosPorSemana: 350 * 5 }, 50).porDia).toBe(6);
  });

  it("dá zero quando o atendimento não cabe no dia", () => {
    expect(capacidadeDasHoras({ ...base, minutosPorSemana: 5 * 40 }, 50)).toEqual({
      porDia: 0,
      porSemana: 0,
      porMes: 0,
    });
  });
});

describe("calcularPlano", () => {
  it("soma o líquido de cada serviço, desconta custos e compara com a meta", () => {
    const r = calcularPlano(base);
    // Terapia: 14/semana · 48/12 = 56 no mês · 200 = 11.200; − 6% − 2% = 10.304.
    expect(r.itens[0]).toMatchObject({ unidadesMes: 56, faturamento: 11_200_00, liquido: 10_304_00 });
    // Avaliação: 2.400 − 6% = 2.256. Sublocação: 600 − 6% = 564.
    expect(r.itens[1]!.liquido).toBe(2_256_00);
    expect(r.itens[2]!.liquido).toBe(564_00);
    expect(r.liquidoServicos).toBe(13_124_00);
    expect(r.renda).toBe(10_124_00);
    expect(r.sobraAlemDaMeta).toBe(2_124_00);
    expect(r.faltaParaMeta).toBe(0);
    expect(r.situacao).toBe("bate");
  });

  it("usa as mesmas contas por serviço que o simulador de hora clínica", () => {
    const r = calcularPlano(base);
    const doSimulador = calcularOutrosServicos(
      [
        { ...terapia, unidadesMes: 56 },
        { ...avaliacao, unidadesMes: 1 },
        { ...sublocacao, unidadesMes: 1 },
      ],
      base,
    );
    expect(r.itens.map((i) => i.liquido)).toEqual(doSimulador.itens.map((i) => i.liquido));
    expect(r.minutosUsados).toBe(doSimulador.minutosMes);
  });

  it("conta o tempo de agenda com o intervalo e mostra a folga", () => {
    const r = calcularPlano(base);
    // 56·60 + 8·70 = 3.920 min usados; agenda: (1.800 + 5·10)·48/12 = 7.400.
    expect(r.minutosUsados).toBe(3_920);
    expect(r.minutosNaAgenda).toBe(7_400);
    expect(r.minutosLivres).toBe(3_480);
    expect(r.minutosFaltando).toBe(0);
  });

  it("diz quanto falta quando o mix não chega na meta", () => {
    const r = calcularPlano({ ...base, metaRendaMensal: cents(12_000_00) });
    expect(r.faltaParaMeta).toBe(1_876_00);
    expect(r.situacao).toBe("falta-dinheiro");
  });

  it("acusa quando os serviços não cabem nas horas", () => {
    const r = calcularPlano({ ...base, minutosPorSemana: 10 * 60 });
    expect(r.minutosFaltando).toBeGreaterThan(0);
    expect(r.situacao).toBe("nao-cabe");
    expect(calcularPlano({ ...base, minutosPorSemana: 10 * 60, metaRendaMensal: cents(20_000_00) }).situacao).toBe(
      "nao-cabe-e-falta",
    );
  });

  it("mostra quanto cada hora de agenda rende", () => {
    const r = calcularPlano(base);
    // Terapia: 10.304 em 56 h → 184/h. Avaliação: 2.256 em 8·70 min → 241,71/h. Sublocação não usa agenda.
    expect(r.itens[0]!.ganhoPorHora).toBe(184_00);
    expect(r.itens[1]!.ganhoPorHora).toBe(241_71);
    expect(r.itens[2]!.ganhoPorHora).toBeNull();
  });

  it("renda pode ficar negativa sem serviços", () => {
    const r = calcularPlano({ ...base, servicos: [] });
    expect(r.renda).toBe(-3_000_00);
    expect(r.faltaParaMeta).toBe(11_000_00);
  });

  it("bate com o preço mínimo do simulador quando o principal ocupa a agenda prevista", () => {
    // Mesmo cenário nas duas telas: só terapia, 30 por semana, preço = preço mínimo do simulador.
    const sim = simular({
      custosFixos: [{ rotulo: "Fixos", valorMensal: cents(3_000_00), origem: { tipo: "manual" } }],
      metaRendaMensal: cents(8_000_00),
      impostoBp: 600,
      taxasBp: 200,
      custoPorSessao: cents(0),
      diasPorSemana: 5,
      minutosPorDia: 360,
      duracaoSessaoMin: 50,
      intervaloMin: 10,
      semanasPorAno: 48,
      ocupacaoBp: 10_000,
      sessoesPrevistasSemana: 30,
    });
    if (!sim.ok) throw new Error("simulação deveria fechar");
    const r = calcularPlano({
      ...base,
      servicos: [{ ...terapia, quantidade: 30, valorUnidade: sim.resultado.precoMinimo }],
    });
    expect(r.faltaParaMeta).toBe(0);
    expect(r.renda - base.metaRendaMensal).toBeLessThan(120);
    expect(r.minutosFaltando).toBe(0);
  });
});

describe("minutosNaAgendaDoMes", () => {
  it("usa as semanas trabalhadas no ano", () => {
    expect(minutosNaAgendaDoMes({ ...base, semanasDeFolga: 0 })).toBe(Math.floor((1_850 * 52) / 12));
  });
});

describe("entradaPlanoSchema", () => {
  it("aceita a entrada de exemplo", () => {
    expect(entradaPlanoSchema.safeParse(base).success).toBe(true);
  });

  it("recusa horas demais para os dias", () => {
    const r = entradaPlanoSchema.safeParse({ ...base, diasPorSemana: 1, minutosPorSemana: 30 * 60 });
    expect(r.success).toBe(false);
  });

  it("recusa imposto e taxa que somam 100%", () => {
    const r = entradaPlanoSchema.safeParse({ ...base, servicos: [{ ...terapia, taxasBp: 9_400 }] });
    expect(r.success).toBe(false);
  });
});

describe("servicoParaPlano", () => {
  it("atendimento vira quantidade por semana a partir da média do mês", () => {
    const s = servicoParaPlano(
      {
        id: "x",
        nome: "Psicoterapia",
        tipo: "session",
        unidade: "atendimento",
        precoUnidade: 200_00,
        volumeDoMes: 46,
        taxaMediaBp: 150,
        duracaoMin: 50,
        encontrosPorUnidade: 1,
      },
      6,
    );
    // 46 no mês · 12 / 46 semanas = 12 por semana.
    expect(s).toMatchObject({ tipo: "atendimento", periodo: "semana", quantidade: 12, taxasBp: 150 });
  });

  it("atendimento raro fica por mês para não virar zero", () => {
    const s = servicoParaPlano({
      id: "c",
      nome: "Casal",
      tipo: "session",
      unidade: "atendimento",
      precoUnidade: 320_00,
      volumeDoMes: 1,
      taxaMediaBp: 0,
      duracaoMin: 80,
      encontrosPorUnidade: 1,
    });
    expect(s).toMatchObject({ periodo: "mes", quantidade: 1 });
  });

  it("pacote e sublocação ficam por mês", () => {
    const pacote = servicoParaPlano({
      id: "p",
      nome: "Avaliação",
      tipo: "session",
      unidade: "pacote",
      precoUnidade: 2_400_00,
      volumeDoMes: 2,
      taxaMediaBp: 0,
      duracaoMin: 60,
      encontrosPorUnidade: 8,
    });
    expect(pacote).toMatchObject({ tipo: "pacote", periodo: "mes", quantidade: 2, encontrosPorUnidade: 8 });
    const sub = servicoParaPlano({
      id: "s",
      nome: "Sala",
      tipo: "room_rental",
      unidade: "atendimento",
      precoUnidade: 600_00,
      volumeDoMes: 1,
      taxaMediaBp: 0,
      duracaoMin: 60,
      encontrosPorUnidade: 1,
    });
    expect(sub).toMatchObject({ tipo: "sublocacao", periodo: "mes", duracaoMin: 0 });
  });

  it("duração de referência é a do atendimento mais feito", () => {
    expect(duracaoDeReferencia([terapia, { ...terapia, id: "c", duracaoMin: 30, quantidade: 2 }])).toBe(50);
    expect(duracaoDeReferencia([avaliacao])).toBe(50);
  });
});
