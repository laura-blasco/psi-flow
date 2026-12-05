import { describe, expect, it } from "vitest";

import { montarMovimentos } from "./movimentos";
import { diaAnterior, extratoDaConta, resumoDaConta, saldoEm, semConta, type Movimento } from "./saldos";

const conta = { id: "nubank", opening_balance_cents: 100_000, opening_on: "2026-12-01" };

function mov(p: Partial<Movimento> & Pick<Movimento, "dia" | "valor">): Movimento {
  return { id: `${p.dia}-${p.valor}`, origem: "avulso", contaId: "nubank", direcao: "in", conferido: false, ...p };
}

const movimentos: Movimento[] = [
  mov({ dia: "2026-11-28", valor: 5_000 }), // antes do saldo inicial: já está nele
  mov({ dia: "2026-12-02", valor: 20_000, origem: "atendimento" }),
  mov({ dia: "2026-12-03", valor: 8_000, direcao: "out", conferido: true }),
  mov({ dia: "2026-12-04", valor: 30_000, contaId: "caixa" }), // outra conta
  mov({ dia: "2026-12-10", valor: 15_000 }), // futuro (hoje = 05/12)
  mov({ dia: "2026-12-04", valor: 9_000, contaId: null }), // sem conta
];

describe("saldoEm", () => {
  it("soma entradas e subtrai saídas a partir do saldo inicial", () => {
    expect(saldoEm(conta, movimentos, "2026-12-05")).toBe(100_000 + 20_000 - 8_000);
  });
  it("antes do saldo inicial devolve o próprio saldo inicial", () => {
    expect(saldoEm(conta, movimentos, "2026-11-30")).toBe(100_000);
  });
  it("aceita saldo inicial negativo", () => {
    expect(saldoEm({ ...conta, opening_balance_cents: -5_000 }, movimentos, "2026-12-02")).toBe(15_000);
  });
});

describe("resumoDaConta", () => {
  it("separa o mês, o saldo de hoje e o que falta conferir", () => {
    const r = resumoDaConta(conta, movimentos, { inicio: "2026-12-01", fimExclusivo: "2027-01-01" }, "2026-12-05");
    expect(r.saldoHoje).toBe(112_000);
    expect(r.entradasNoPeriodo).toBe(35_000); // inclui o previsto do dia 10
    expect(r.saidasNoPeriodo).toBe(8_000);
    expect(r.quantidadeNoPeriodo).toBe(3);
    // 28/11 e 02/12 não conferidos; o do dia 10 ainda não aconteceu.
    expect(r.aConferir).toBe(2);
  });
});

describe("extratoDaConta", () => {
  const periodo = { inicio: "2026-12-01", fimExclusivo: "2027-01-01" };
  it("abre com o saldo inicial, corre o saldo e fecha em hoje", () => {
    const e = extratoDaConta(conta, movimentos, periodo, "2026-12-05");
    expect(e.saldoInicial).toBe(100_000);
    expect(e.linhas.map((l) => l.saldoDepois)).toEqual([120_000, 112_000, null]);
    expect(e.saldoFinal).toBe(112_000);
    expect(e.conferidos).toBe(1);
    expect(e.entradas).toBe(35_000);
  });
  it("mês seguinte abre com o fechamento do anterior", () => {
    const e = extratoDaConta(conta, movimentos, { inicio: "2027-01-01", fimExclusivo: "2027-02-01" }, "2027-01-15");
    expect(e.saldoInicial).toBe(127_000);
    expect(e.linhas).toEqual([]);
    expect(e.saldoFinal).toBe(127_000);
  });
  it("mês futuro não soma nada além do saldo atual", () => {
    const e = extratoDaConta(conta, movimentos, { inicio: "2027-03-01", fimExclusivo: "2027-04-01" }, "2026-12-05");
    expect(e.saldoInicial).toBe(e.saldoFinal);
  });
});

describe("semConta", () => {
  it("lista só os movimentos do período sem conta", () => {
    expect(semConta(movimentos, { inicio: "2026-12-01", fimExclusivo: "2027-01-01" }).map((m) => m.valor)).toEqual([
      9_000,
    ]);
  });
});

describe("diaAnterior", () => {
  it("volta um dia, inclusive na virada do ano", () => {
    expect(diaAnterior("2027-01-01")).toBe("2026-12-31");
    expect(diaAnterior("2028-03-01")).toBe("2028-02-29");
  });
});

describe("montarMovimentos", () => {
  it("usa o líquido, o dia do pagamento no fuso e ignora consulta de pacote", () => {
    const m = montarMovimentos(
      {
        atendimentos: [
          { id: "a", paid_at: "2026-12-05T01:30:00Z", net_cents: 8_100, account_id: "c", reconciled_at: null },
          { id: "b", paid_at: "2026-12-05T15:00:00Z", net_cents: 0, account_id: "c", reconciled_at: null },
        ],
        pacotes: [
          { id: "p", paid_at: "2026-12-02T12:00:00Z", net_cents: 72_000, account_id: null, reconciled_at: "x" },
        ],
        lancamentos: [
          {
            id: "l",
            direction: "out",
            amount_cents: 3_000,
            occurred_on: "2026-12-03",
            account_id: "c",
            reconciled_at: null,
          },
        ],
      },
      "America/Sao_Paulo",
    );
    expect(m).toEqual([
      {
        id: "a",
        origem: "atendimento",
        contaId: "c",
        direcao: "in",
        valor: 8_100,
        dia: "2026-12-04",
        conferido: false,
      },
      { id: "p", origem: "pacote", contaId: null, direcao: "in", valor: 72_000, dia: "2026-12-02", conferido: true },
      { id: "l", origem: "avulso", contaId: "c", direcao: "out", valor: 3_000, dia: "2026-12-03", conferido: false },
    ]);
  });
});
