import { describe, expect, it } from "vitest";

import { costSchema, officeSchema } from "./schemas";

describe("consultório", () => {
  it("aceita só o nome e o tipo", () => {
    expect(officeSchema.parse({ name: " Sala Centro ", kind: "own" })).toEqual({
      name: "Sala Centro",
      kind: "own",
      hourlyRate: null,
      address: null,
    });
  });

  it("guarda o valor por hora só em sala sublocada", () => {
    expect(officeSchema.parse({ name: "Sala", kind: "hourly", hourlyRate: "35,00" }).hourlyRate).toBe(3500);
    expect(officeSchema.parse({ name: "Sala", kind: "own", hourlyRate: "35,00" }).hourlyRate).toBeNull();
  });

  it("recusa tipo desconhecido e nome vazio", () => {
    expect(officeSchema.safeParse({ name: "", kind: "own" }).success).toBe(false);
    expect(officeSchema.safeParse({ name: "Sala", kind: "castelo" }).success).toBe(false);
  });
});

describe("custo", () => {
  const valido = { description: "Aluguel", amount: "1.200,00", kind: "fixed", recurrence: "monthly" };

  it("converte o valor para centavos e aceita custo geral", () => {
    expect(costSchema.parse(valido)).toMatchObject({ amount: 120000, officeId: null, dueDay: null });
  });

  it("aceita dia de vencimento de 1 a 31", () => {
    expect(costSchema.parse({ ...valido, dueDay: "10" }).dueDay).toBe(10);
    expect(costSchema.safeParse({ ...valido, dueDay: "32" }).success).toBe(false);
    expect(costSchema.safeParse({ ...valido, dueDay: "0" }).success).toBe(false);
  });

  it("recusa valor zero, negativo ou inválido", () => {
    for (const amount of ["0", "-10", "abc", ""]) {
      expect(costSchema.safeParse({ ...valido, amount }).success).toBe(false);
    }
  });

  it("recusa consultório com id inválido", () => {
    expect(costSchema.safeParse({ ...valido, officeId: "1 or 1=1" }).success).toBe(false);
  });
});
