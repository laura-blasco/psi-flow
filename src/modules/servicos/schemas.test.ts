import { describe, expect, it } from "vitest";

import { serviceSchema } from "./schemas";

describe("serviço", () => {
  it("converte duração e valor", () => {
    expect(serviceSchema.parse({ name: "Sessão individual", durationMinutes: "50", price: "200" })).toEqual({
      name: "Sessão individual",
      durationMinutes: 50,
      price: 20000,
    });
  });

  it("aceita serviço gratuito", () => {
    expect(serviceSchema.parse({ name: "Triagem", durationMinutes: "20", price: "0" }).price).toBe(0);
  });

  it.each(["0", "4", "601", "50.5", "abc"])("recusa duração %s", (durationMinutes) => {
    expect(serviceSchema.safeParse({ name: "X", durationMinutes, price: "100" }).success).toBe(false);
  });
});
