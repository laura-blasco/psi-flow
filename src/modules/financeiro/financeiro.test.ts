import { describe, expect, it } from "vitest";

import { cents } from "@/lib/format/money";
import { simular, type EntradaSimulador } from "@/modules/precificacao/simulador";

import { custosParaSimulador, custosPrevistos, type CustoDoResumo } from "./custos";
import { entradasDoMes, type AtendimentoDoResumo, type PacoteDoResumo } from "./entradas";
import { limitesDoMes } from "./mes";
import { resumoDoMes } from "./resumo";

const consultorios = [
  { id: "centro", name: "Sala Centro" },
  { id: "online", name: "Online" },
];

const custos: CustoDoResumo[] = [
  { id: "1", office_id: "centro", description: "Aluguel", amount_cents: 120000, recurrence: "monthly" },
  { id: "2", office_id: "centro", description: "Condomínio", amount_cents: 30000, recurrence: "monthly" },
  { id: "3", office_id: null, description: "Anuidade CRP", amount_cents: 60000, recurrence: "yearly" },
  { id: "4", office_id: null, description: "Contador", amount_cents: 25000, recurrence: "monthly" },
  // Consultório arquivado: não está na lista, então não entra.
  { id: "5", office_id: "arquivado", description: "Sala antiga", amount_cents: 99900, recurrence: "monthly" },
];

describe("custos previstos do mês", () => {
  const p = custosPrevistos(consultorios, custos);

  it("soma por consultório, gerais e total, com anuais divididos por 12", () => {
    expect(p.porConsultorio.map((o) => [o.nome, o.total])).toEqual([
      ["Sala Centro", 150000],
      ["Online", 0],
    ]);
    expect(p.gerais.total).toBe(5000 + 25000);
    expect(p.total).toBe(180000);
  });

  it("deixa de fora custos de consultório arquivado", () => {
    expect(p.porConsultorio.flatMap((o) => o.itens).some((i) => i.id === "5")).toBe(false);
  });

  it("vira custos fixos do simulador, sem consultórios zerados", () => {
    const linhas = custosParaSimulador(p);
    expect(linhas).toEqual([
      { rotulo: "Sala Centro", valorMensal: 150000, origem: { tipo: "consultorio", consultorioId: "centro" } },
      { rotulo: "Custos gerais", valorMensal: 30000, origem: { tipo: "gerais" } },
    ]);
  });

  it("o simulador usa os custos reais", () => {
    const entrada: EntradaSimulador = {
      custosFixos: custosParaSimulador(p),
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
    const r = simular(entrada);
    expect(r.ok && r.resultado.custosFixosMes).toBe(180000);
  });

  it("sem cadastro, tudo zero", () => {
    const vazio = custosPrevistos([], []);
    expect(vazio.total).toBe(0);
    expect(custosParaSimulador(vazio)).toEqual([]);
  });
});

const dez = limitesDoMes({ ano: 2026, mes: 12 }, "America/Sao_Paulo");

function at(p: Partial<AtendimentoDoResumo>): AtendimentoDoResumo {
  return {
    status: "scheduled",
    starts_at: "2026-12-10T13:00:00Z",
    office_id: "centro",
    price_cents: 20000,
    fee_cents: 0,
    net_cents: 20000,
    paid_at: null,
    ...p,
  };
}

describe("entradas do mês", () => {
  const atendimentos = [
    at({ status: "done", paid_at: "2026-12-10T15:00:00Z" }),
    at({ status: "done" }), // realizado, falta pagar
    at({ status: "scheduled", office_id: "online", price_cents: 18000, fee_cents: 2700, net_cents: 15300 }),
    at({ status: "no_show" }),
    at({ status: "no_show", paid_at: "2026-12-12T12:00:00Z" }), // falta cobrada
    at({ status: "cancelled" }),
    at({ status: "scheduled", office_id: null, net_cents: 15000, price_cents: 15000 }), // avulsa
    // Sessão de novembro paga em dezembro: entra só no recebido.
    at({ status: "done", starts_at: "2026-11-28T13:00:00Z", paid_at: "2026-12-02T13:00:00Z" }),
    // 30/11 às 22h em São Paulo: é novembro.
    at({ status: "scheduled", starts_at: "2026-12-01T01:00:00Z" }),
  ];
  const e = entradasDoMes(atendimentos, dez);

  it("previsto: agendados, realizados e faltas cobradas", () => {
    expect(e.previsto.quantidade).toBe(5);
    expect(e.previsto.bruto).toBe(20000 + 20000 + 18000 + 20000 + 15000);
    expect(e.previsto.taxas).toBe(2700);
    expect(e.previsto.liquido).toBe(20000 + 20000 + 15300 + 20000 + 15000);
  });

  it("realizado e a receber", () => {
    expect(e.realizado.quantidade).toBe(2);
    expect(e.aReceber.quantidade).toBe(1);
    expect(e.aReceber.liquido).toBe(20000);
  });

  it("recebido pela data do pagamento", () => {
    expect(e.recebido.quantidade).toBe(3);
    expect(e.recebido.liquido).toBe(60000);
  });

  it("conta faltas e cancelamentos", () => {
    expect(e.faltas).toBe(2);
    expect(e.cancelados).toBe(1);
  });

  it("resumo: sobra prevista e por consultório", () => {
    const r = resumoDoMes(custosPrevistos(consultorios, custos), e);
    expect(r.custos).toBe(180000);
    expect(r.entradasPrevistas).toBe(90300);
    expect(r.sobraPrevista).toBe(90300 - 180000);
    expect(r.sobraAteAgora).toBe(60000 - 180000);
    expect(r.porConsultorio).toEqual([
      { consultorioId: "centro", nome: "Sala Centro", custos: 150000, entradasPrevistas: 60000, resultado: -90000 },
      { consultorioId: "online", nome: "Online", custos: 0, entradasPrevistas: 15300, resultado: 15300 },
      { consultorioId: null, nome: "Sem consultório", custos: 0, entradasPrevistas: 15000, resultado: 15000 },
    ]);
  });

  it("mês sem atendimentos", () => {
    const vazio = entradasDoMes([], dez);
    expect(vazio.previsto).toEqual({ quantidade: 0, bruto: 0, taxas: 0, liquido: 0 });
    const r = resumoDoMes(custosPrevistos(consultorios, custos), vazio);
    expect(r.porConsultorio).toHaveLength(2);
    expect(r.sobraPrevista).toBe(-180000);
  });
});

function pacote(p: Partial<PacoteDoResumo>): PacoteDoResumo {
  return {
    kind: "session",
    sold_at: "2026-12-03T13:00:00Z",
    office_id: "centro",
    price_cents: 60000,
    fee_cents: 0,
    net_cents: 60000,
    paid_at: null,
    cancelled_at: null,
    ...p,
  };
}

describe("pacotes e sublocação no mês", () => {
  const atendimentos = [
    at({ status: "done", paid_at: "2026-12-10T15:00:00Z" }), // sessão comum paga
    // 4 encontros do pacote: valor zero, não somam dinheiro.
    at({ status: "done", price_cents: 0, net_cents: 0, package_id: "p1" }),
    at({ status: "no_show", price_cents: 0, net_cents: 0, package_id: "p1" }),
    at({ status: "scheduled", price_cents: 0, net_cents: 0, package_id: "p1" }),
    at({ status: "cancelled", price_cents: 0, net_cents: 0, package_id: "p1" }),
    // Sublocação de 4 h a R$ 40/h na Sala Centro, realizada e não paga.
    at({ status: "done", kind: "room_rental", price_cents: 16000, net_cents: 16000 }),
  ];
  const pacotes = [
    pacote({ paid_at: "2026-12-03T14:00:00Z", fee_cents: 3000, net_cents: 57000 }), // vendido e pago em dezembro
    pacote({ sold_at: "2026-12-20T13:00:00Z" }), // vendido, ainda não pago
    pacote({ sold_at: "2026-12-21T13:00:00Z", cancelled_at: "2026-12-22T13:00:00Z" }), // cancelado sem pagar
    pacote({ sold_at: "2026-11-25T13:00:00Z", paid_at: "2026-12-01T13:00:00Z" }), // de novembro, pago em dezembro
    pacote({ kind: "room_rental", price_cents: 40000, net_cents: 40000 }), // turnos sublocados
  ];
  const e = entradasDoMes(atendimentos, dez, pacotes);

  it("pacote é uma entrada só; as consultas dele não somam de novo", () => {
    expect(e.previsto.liquido).toBe(20000 + 16000 + 57000 + 60000 + 40000);
    expect(e.previsto.quantidade).toBe(5);
    expect(e.sessoesDePacote).toBe(3);
  });

  it("separa o previsto por origem", () => {
    expect(e.previstoPorOrigem).toEqual({
      atendimentos: 20000,
      pacotes: 57000 + 60000,
      sublocacao: 16000 + 40000,
      avulsos: 0,
    });
  });

  it("pacote não pago fica a receber; cancelado sem pagar sai", () => {
    expect(e.aReceber.liquido).toBe(16000 + 60000 + 40000);
    expect(e.realizado.quantidade).toBe(5);
  });

  it("recebido pela data do pagamento, também para pacote de outro mês", () => {
    expect(e.recebido.liquido).toBe(20000 + 57000 + 60000);
  });

  it("faltas e cancelamentos contam consultas, não pacotes", () => {
    expect(e.faltas).toBe(1);
    expect(e.cancelados).toBe(1);
  });

  it("sublocação ajuda a pagar o consultório", () => {
    const r = resumoDoMes(custosPrevistos(consultorios, custos), e);
    const centro = r.porConsultorio.find((o) => o.consultorioId === "centro");
    expect(centro?.entradasPrevistas).toBe(e.previsto.liquido);
  });
});
