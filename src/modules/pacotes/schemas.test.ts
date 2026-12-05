import { describe, expect, it } from "vitest";

import { editPackageSchema, sellPackageSchema } from "./schemas";

const SERVICO = "6f1c1e7e-8c1a-4f39-9a51-1f2d4c3b2a10";
const PACIENTE = "7a2d2f8f-9d2b-4a4a-8b62-2a3e5d4c3b21";

describe("venda de pacote", () => {
  it("com paciente, valor do serviço e já pago", () => {
    expect(
      sellPackageSchema.parse({ patientId: PACIENTE, serviceId: SERVICO, soldOn: "2026-12-05", paid: "on" }),
    ).toMatchObject({ patientId: PACIENTE, price: null, paid: true, title: null });
  });

  it("sem paciente precisa de quem contratou", () => {
    const r = sellPackageSchema.safeParse({ serviceId: SERVICO, soldOn: "2026-12-05" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["title"]);
    expect(sellPackageSchema.parse({ serviceId: SERVICO, soldOn: "2026-12-05", title: "Dra. Paula" }).title).toBe(
      "Dra. Paula",
    );
  });

  it("valor negociado em centavos", () => {
    expect(
      sellPackageSchema.parse({ patientId: PACIENTE, serviceId: SERVICO, soldOn: "2026-12-05", price: "550,00" }).price,
    ).toBe(55000);
  });

  it("recusa data inválida", () => {
    expect(sellPackageSchema.safeParse({ patientId: PACIENTE, serviceId: SERVICO, soldOn: "05/12" }).success).toBe(
      false,
    );
  });
});

describe("edição de pacote", () => {
  it.each(["0", "101", "2,5"])("recusa %s encontros", (sessionsTotal) => {
    expect(
      editPackageSchema.safeParse({ id: SERVICO, price: "600", sessionsTotal, soldOn: "2026-12-05" }).success,
    ).toBe(false);
  });
});
