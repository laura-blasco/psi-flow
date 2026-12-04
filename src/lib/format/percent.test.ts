import { describe, expect, it } from "vitest";

import { bpsToInput, formatBps, parsePercentToBps } from "./percent";

describe("percentual em pontos-base", () => {
  it.each([
    ["2,9", 290],
    ["2,99%", 299],
    ["15", 1500],
    ["0", 0],
    ["100", 10000],
    ["3.5", 350],
    [" 12,5 % ", 1250],
  ])("converte %s em %i", (entrada, esperado) => {
    expect(parsePercentToBps(entrada)).toBe(esperado);
  });

  it.each(["", "abc", "100,01", "2,999", "-1", "1.000"])("recusa %s", (entrada) => {
    expect(parsePercentToBps(entrada)).toBeNull();
  });

  it("formata sem zeros sobrando", () => {
    expect(formatBps(290)).toBe("2,9%");
    expect(formatBps(1500)).toBe("15%");
    expect(formatBps(299)).toBe("2,99%");
    expect(bpsToInput(5)).toBe("0,05");
  });
});
