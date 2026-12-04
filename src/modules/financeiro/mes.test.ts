import { describe, expect, it } from "vitest";

import { dataNoMes, limitesDoMes, mesAtual, mesParaTexto, noMes, parseMes, rotuloDoMes, somarMeses } from "./mes";

const SP = "America/Sao_Paulo";

describe("mês do resumo", () => {
  it("lê e escreve o mês da URL", () => {
    expect(parseMes("2026-12")).toEqual({ ano: 2026, mes: 12 });
    expect(mesParaTexto({ ano: 2027, mes: 3 })).toBe("2027-03");
  });

  it.each(["2026-13", "2026-1", "26-01", "", undefined, ["2026-01"], "1999-01"])("recusa %j", (v) => {
    expect(parseMes(v)).toBeNull();
  });

  it("anda pelos meses atravessando o ano", () => {
    expect(somarMeses({ ano: 2026, mes: 12 }, 1)).toEqual({ ano: 2027, mes: 1 });
    expect(somarMeses({ ano: 2026, mes: 1 }, -1)).toEqual({ ano: 2025, mes: 12 });
    expect(somarMeses({ ano: 2026, mes: 5 }, -17)).toEqual({ ano: 2024, mes: 12 });
  });

  it("começa e termina o mês à meia-noite de São Paulo", () => {
    const l = limitesDoMes({ ano: 2026, mes: 12 }, SP);
    expect(l.inicio.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(l.fim.toISOString()).toBe("2027-01-01T03:00:00.000Z");
    expect(l.primeiroDia).toBe("2026-12-01");
    expect(l.primeiroDiaSeguinte).toBe("2027-01-01");
  });

  it("respeita horário de verão de outros fusos", () => {
    // Nova York: novembro começa em EDT (−4h) e dezembro em EST (−5h).
    const l = limitesDoMes({ ano: 2026, mes: 11 }, "America/New_York");
    expect(l.inicio.toISOString()).toBe("2026-11-01T04:00:00.000Z");
    expect(l.fim.toISOString()).toBe("2026-12-01T05:00:00.000Z");
  });

  it("uma sessão às 22h do dia 30 de novembro em São Paulo é de novembro", () => {
    const dez = limitesDoMes({ ano: 2026, mes: 12 }, SP);
    expect(noMes("2026-12-01T01:00:00Z", dez)).toBe(false);
    expect(noMes("2026-12-01T03:00:00Z", dez)).toBe(true);
    expect(noMes("2027-01-01T02:59:59Z", dez)).toBe(true);
    expect(noMes(null, dez)).toBe(false);
  });

  it("compara datas sem hora", () => {
    const dez = limitesDoMes({ ano: 2026, mes: 12 }, SP);
    expect(dataNoMes("2026-12-31", dez)).toBe(true);
    expect(dataNoMes("2027-01-01", dez)).toBe(false);
    expect(dataNoMes("2026-11-30", dez)).toBe(false);
  });

  it("sabe o mês atual no fuso", () => {
    expect(mesAtual(SP, new Date("2027-01-01T02:00:00Z"))).toEqual({ ano: 2026, mes: 12 });
    expect(mesAtual("UTC", new Date("2027-01-01T02:00:00Z"))).toEqual({ ano: 2027, mes: 1 });
  });

  it("escreve o nome do mês", () => {
    expect(rotuloDoMes({ ano: 2026, mes: 12 })).toBe("dezembro de 2026");
  });
});
