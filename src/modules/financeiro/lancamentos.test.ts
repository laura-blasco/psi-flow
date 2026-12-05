import { describe, expect, it } from "vitest";

import { cents } from "@/lib/format/money";

import { custosPrevistos } from "./custos";
import { entradasDoMes, type AtendimentoDoResumo } from "./entradas";
import { lancamentoSchema } from "./lancamento-schema";
import { custosComSaidas, saidasDoMes, totaisAvulsos, type LancamentoAvulso } from "./lancamentos";
import { limitesDoMes } from "./mes";
import { resumoDoMes } from "./resumo";

const dez = limitesDoMes({ ano: 2026, mes: 12 }, "America/Sao_Paulo");
const HOJE = "2026-12-10";

const lancamentos: LancamentoAvulso[] = [
  { direction: "in", amount_cents: 20000, occurred_on: "2026-12-05", office_id: "centro" }, // aluguel de sala
  { direction: "in", amount_cents: 15000, occurred_on: "2026-12-20", office_id: null }, // futura
  { direction: "in", amount_cents: 99999, occurred_on: "2026-11-30", office_id: null }, // outro mês
  { direction: "out", amount_cents: 8000, occurred_on: "2026-12-01", office_id: null }, // material
  { direction: "out", amount_cents: 5000, occurred_on: "2026-12-31", office_id: "centro" },
  { direction: "out", amount_cents: 3000, occurred_on: "2026-12-02", office_id: "arquivado" },
  { direction: "out", amount_cents: 77777, occurred_on: "2027-01-01", office_id: null }, // outro mês
];

const atendimento: AtendimentoDoResumo = {
  status: "done",
  starts_at: "2026-12-03T13:00:00Z",
  office_id: "centro",
  price_cents: 20000,
  fee_cents: 0,
  net_cents: 20000,
  paid_at: null,
};

describe("entradas avulsas no resumo do mês", () => {
  const e = entradasDoMes([atendimento], dez, [], { lancamentos, hoje: HOJE });

  it("somam no previsto pela data, sem taxa, e aparecem como origem própria", () => {
    expect(e.previsto.liquido).toBe(20000 + 20000 + 15000);
    expect(e.previsto.taxas).toBe(0);
    expect(e.previstoPorOrigem.avulsos).toBe(35000);
    expect(e.previstoPorOrigem.atendimentos).toBe(20000);
  });

  it("só contam como recebidas quando a data já chegou", () => {
    expect(e.recebido.liquido).toBe(20000);
    expect(e.realizado.liquido).toBe(20000 + 20000);
  });

  it("nunca ficam a receber (só o atendimento não pago fica)", () => {
    expect(e.aReceber.liquido).toBe(20000);
    expect(e.aReceber.quantidade).toBe(1);
  });

  it("entram no consultório escolhido ou em 'sem consultório'", () => {
    expect(e.previstoPorConsultorio.get("centro")).toBe(40000);
    expect(e.previstoPorConsultorio.get(null)).toBe(15000);
  });

  it("sem lançamentos, nada muda", () => {
    const sem = entradasDoMes([atendimento], dez);
    expect(sem.previsto.liquido).toBe(20000);
    expect(sem.previstoPorOrigem.avulsos).toBe(0);
  });
});

describe("saídas avulsas nos custos do mês", () => {
  const base = custosPrevistos(
    [{ id: "centro", name: "Sala Centro" }],
    [{ id: "1", office_id: "centro", description: "Aluguel", amount_cents: 120000, recurrence: "monthly" }],
  );
  const saidas = saidasDoMes(lancamentos, dez);
  const custos = custosComSaidas(base, saidas);

  it("pegam só as saídas do mês", () => {
    expect(saidas.quantidade).toBe(3);
    expect(saidas.total).toBe(16000);
  });

  it("somam no consultório e nos gerais (arquivado vai para os gerais)", () => {
    expect(custos.porConsultorio[0]?.total).toBe(125000);
    expect(custos.porConsultorio[0]?.itens.at(-1)).toEqual({
      id: "saidas-avulsas",
      descricao: "Saídas avulsas",
      valorMensal: 5000,
    });
    expect(custos.gerais.total).toBe(11000);
    expect(custos.total).toBe(120000 + 16000);
  });

  it("entram na sobra prevista e na sobra até agora", () => {
    const entradas = entradasDoMes([atendimento], dez, [], { lancamentos, hoje: HOJE });
    const r = resumoDoMes(custos, entradas);
    expect(r.custos).toBe(136000);
    expect(r.sobraPrevista).toBe(55000 - 136000);
    expect(r.sobraAteAgora).toBe(20000 - 136000);
  });

  it("sem saídas, devolve os mesmos custos", () => {
    expect(custosComSaidas(base, saidasDoMes([], dez))).toBe(base);
  });
});

describe("totais da lista de lançamentos", () => {
  it("soma entradas e saídas do mês e o saldo", () => {
    expect(totaisAvulsos(lancamentos, dez)).toEqual({
      entradas: cents(35000),
      saidas: cents(16000),
      saldo: cents(19000),
    });
  });
});

describe("validação do lançamento no servidor", () => {
  const ok = { direction: "in", amount: "200,00", occurredOn: "2026-12-05" };

  it("aceita só valor, tipo e data; opcionais vazios viram nulo", () => {
    const r = lancamentoSchema.parse({ ...ok, category: "", description: " ", officeId: "" });
    expect(r).toMatchObject({ amount: 20000, category: null, description: null, officeId: null });
  });

  it("recusa valor zero, data inexistente e categoria da outra direção", () => {
    expect(lancamentoSchema.safeParse({ ...ok, amount: "0" }).success).toBe(false);
    expect(lancamentoSchema.safeParse({ ...ok, occurredOn: "2026-02-31" }).success).toBe(false);
    expect(lancamentoSchema.safeParse({ ...ok, category: "material" }).success).toBe(false);
    expect(lancamentoSchema.safeParse({ ...ok, direction: "out", category: "material" }).success).toBe(true);
  });

  it("recusa direção desconhecida e consultório que não é uuid", () => {
    expect(lancamentoSchema.safeParse({ ...ok, direction: "talvez" }).success).toBe(false);
    expect(lancamentoSchema.safeParse({ ...ok, officeId: "sala-1" }).success).toBe(false);
  });
});
