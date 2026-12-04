import { describe, expect, it } from "vitest";

import { monthlyCostCents, totalMonthlyCents } from "./costs";

describe("peso mensal dos custos", () => {
  it("custo mensal entra inteiro", () => {
    expect(monthlyCostCents({ amount_cents: 45000, recurrence: "monthly" })).toBe(45000);
  });

  it("custo anual é dividido por 12, arredondado ao centavo", () => {
    expect(monthlyCostCents({ amount_cents: 60000, recurrence: "yearly" })).toBe(5000);
    expect(monthlyCostCents({ amount_cents: 10000, recurrence: "yearly" })).toBe(833);
    expect(monthlyCostCents({ amount_cents: 10006, recurrence: "yearly" })).toBe(834);
  });

  it("soma custos de recorrências diferentes", () => {
    expect(
      totalMonthlyCents([
        { amount_cents: 45000, recurrence: "monthly" },
        { amount_cents: 60000, recurrence: "yearly" },
      ]),
    ).toBe(50000);
  });

  it("lista vazia custa zero", () => {
    expect(totalMonthlyCents([])).toBe(0);
  });
});
