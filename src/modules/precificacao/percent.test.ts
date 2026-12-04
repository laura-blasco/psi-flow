import { describe, expect, it } from "vitest";

import { formatPercent, parsePercent } from "./percent";

describe("percentuais em pontos-base", () => {
  it.each([
    ["6", 600],
    ["6,5", 650],
    ["6.5", 650],
    ["6,25%", 625],
    [" 0 ", 0],
    ["100", 10000],
    ["15,5 %", 1550],
  ])("converte %j para %i pb", (entrada, esperado) => {
    expect(parsePercent(entrada)).toBe(esperado);
  });

  it.each(["", "abc", "-1", "100,01", "101", "6,555", "1.000"])("rejeita %j", (entrada) => {
    expect(parsePercent(entrada)).toBeNull();
  });

  it("formata", () => {
    expect(formatPercent(650)).toBe("6,5%");
    expect(formatPercent(1550)).toBe("15,5%");
    expect(formatPercent(0)).toBe("0%");
  });
});
