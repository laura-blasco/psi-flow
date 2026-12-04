import { describe, expect, it } from "vitest";

import { describeService, describeUsage, hourlyPrice, packageUsage, pricePerMeeting, suggestedPrice } from "./cobranca";

describe("valor por hora", () => {
  it.each([
    [18000, 60, 18000],
    [18000, 90, 27000],
    [18000, 50, 15000],
    [4000, 240, 16000],
    [10000, 45, 7500],
    [100, 1, 2], // 1,666… centavo arredonda para 2
    [18000, 0, 0],
  ])("hora %i por %i min = %i", (hora, min, esperado) => {
    expect(hourlyPrice(hora, min)).toBe(esperado);
  });
});

describe("valor sugerido na consulta", () => {
  it("por sessão ignora a duração", () => {
    expect(suggestedPrice({ pricing: "per_session", priceCents: 20000 }, 90)).toBe(20000);
  });
  it("por hora acompanha a duração", () => {
    expect(suggestedPrice({ pricing: "per_hour", priceCents: 18000 }, 30)).toBe(9000);
  });
  it("pacote não cobra na consulta (o dinheiro está no pacote)", () => {
    expect(suggestedPrice({ pricing: "package", priceCents: 60000, packageSessions: 4 }, 50)).toBe(0);
  });
});

describe("descrição do serviço", () => {
  it.each([
    [{ pricing: "per_session", priceCents: 20000, durationMinutes: 50 }, "R$ 200,00 · 50 min"],
    [{ pricing: "per_hour", priceCents: 18000, durationMinutes: 60 }, "R$ 180,00/hora"],
    [{ pricing: "package", priceCents: 60000, packageSessions: 4, durationMinutes: 50 }, "R$ 600,00 · 4 encontros"],
  ] as const)("%o", (s, texto) => {
    expect(describeService(s)).toBe(texto);
  });
  it("valor médio por encontro", () => {
    expect(pricePerMeeting(60000, 4)).toBe(15000);
    expect(pricePerMeeting(100000, 3)).toBe(33333);
  });
});

describe("uso do pacote", () => {
  it("cancelada devolve o encontro, falta consome", () => {
    const u = packageUsage(4, ["done", "no_show", "cancelled", "scheduled"]);
    expect(u).toEqual({ total: 4, used: 3, happened: 2, remaining: 1 });
    expect(describeUsage(u)).toBe("3 de 4 usados");
  });
  it("nunca mostra saldo negativo", () => {
    expect(packageUsage(1, ["done", "done"]).remaining).toBe(0);
  });
});
