import { describe, expect, it } from "vitest";

import { cents, centsToInput, formatBRL, parseBRL, percentOf } from "./money";

describe("dinheiro em centavos", () => {
  it("formata em reais", () => {
    expect(formatBRL(cents(15000))).toBe("R$ 150,00");
    expect(formatBRL(cents(164300))).toBe("R$ 1.643,00");
    expect(formatBRL(cents(5))).toBe("R$ 0,05");
  });

  it.each([
    ["150", 15000],
    ["150,5", 15050],
    ["150,50", 15050],
    ["1.500,00", 150000],
    ["R$ 1.500,99", 150099],
    ["0,01", 1],
    ["-20,00", -2000],
  ])("converte %s para %i centavos", (entrada, esperado) => {
    expect(parseBRL(entrada)).toBe(esperado);
  });

  it.each(["", "abc", "1,234", "1.50", "12.34,00", "1,2,3"])("rejeita entrada inválida %j", (entrada) => {
    expect(parseBRL(entrada)).toBeNull();
  });

  it("recusa centavos fracionados", () => {
    expect(() => cents(10.5)).toThrow(RangeError);
  });

  it("aplica percentual arredondando para o centavo", () => {
    expect(percentOf(cents(16430_00), 2.9)).toBe(47647);
    expect(percentOf(cents(100), 33.333)).toBe(33);
  });
});

describe("centavos para campo de formulário", () => {
  it.each([
    [15000, "150,00"],
    [150099, "1.500,99"],
    [5, "0,05"],
    [-2000, "-20,00"],
  ])("%i vira %s", (valor, esperado) => {
    expect(centsToInput(valor)).toBe(esperado);
  });

  it("vazio quando não há valor", () => {
    expect(centsToInput(null)).toBe("");
  });
});
