import { describe, expect, it } from "vitest";

import { serviceSchema } from "./schemas";

const SALA = "6f1c1e7e-8c1a-4f39-9a51-1f2d4c3b2a10";

describe("serviço", () => {
  it("converte duração e valor (por sessão é o padrão)", () => {
    expect(serviceSchema.parse({ name: "Sessão individual", durationMinutes: "50", price: "200" })).toEqual({
      name: "Sessão individual",
      kind: "session",
      pricing: "per_session",
      durationMinutes: 50,
      price: 20000,
      packageSessions: null,
      officeId: null,
    });
  });

  it("aceita serviço gratuito", () => {
    expect(serviceSchema.parse({ name: "Triagem", durationMinutes: "20", price: "0" }).price).toBe(0);
  });

  it.each(["0", "4", "601", "50.5", "abc"])("recusa duração %s", (durationMinutes) => {
    expect(serviceSchema.safeParse({ name: "X", durationMinutes, price: "100" }).success).toBe(false);
  });

  it("serviço por hora guarda o valor da hora", () => {
    const s = serviceSchema.parse({ name: "Supervisão", pricing: "per_hour", durationMinutes: "60", price: "180" });
    expect(s).toMatchObject({ pricing: "per_hour", price: 18000, packageSessions: null });
  });

  it("pacote exige o número de encontros", () => {
    const r = serviceSchema.safeParse({ name: "Mensal", pricing: "package", durationMinutes: "50", price: "600" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["packageSessions"]);
    expect(
      serviceSchema.parse({
        name: "Mensal",
        pricing: "package",
        durationMinutes: "50",
        price: "600",
        packageSessions: "4",
      }).packageSessions,
    ).toBe(4);
  });

  it("descarta encontros quando não é pacote", () => {
    expect(
      serviceSchema.parse({ name: "X", durationMinutes: "50", price: "100", packageSessions: "4" }).packageSessions,
    ).toBeNull();
  });

  it("sublocação exige a sala", () => {
    const base = { name: "Sala 1", kind: "room_rental", pricing: "per_hour", durationMinutes: "240", price: "40" };
    expect(serviceSchema.safeParse(base).success).toBe(false);
    expect(serviceSchema.parse({ ...base, officeId: SALA })).toMatchObject({ kind: "room_rental", officeId: SALA });
  });
});
