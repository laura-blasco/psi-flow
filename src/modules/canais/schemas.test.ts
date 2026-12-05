import { describe, expect, it } from "vitest";

import { channelSchema } from "./schemas";

describe("canal de origem", () => {
  it("particular sem taxa só precisa de nome e tipo", () => {
    expect(channelSchema.parse({ name: "Particular", kind: "private" })).toEqual({
      name: "Particular",
      kind: "private",
      feePercent: 0,
      feeFixed: 0,
      payoutDays: 0,
      accountId: null,
    });
  });

  it("guarda a conta onde o repasse cai, e recusa id inválido", () => {
    const id = "6f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";
    expect(channelSchema.parse({ name: "Conexa", kind: "platform", accountId: id }).accountId).toBe(id);
    expect(channelSchema.safeParse({ name: "Conexa", kind: "platform", accountId: "x" }).success).toBe(false);
  });

  it("plataforma com taxa percentual, fixa e prazo", () => {
    expect(
      channelSchema.parse({
        name: "Plataforma",
        kind: "platform",
        feePercent: "15,5",
        feeFixed: "2,00",
        payoutDays: "30",
      }),
    ).toMatchObject({ feePercent: 1550, feeFixed: 200, payoutDays: 30 });
  });

  it("recusa taxa acima de 100% e prazo acima de um ano", () => {
    expect(channelSchema.safeParse({ name: "X", kind: "platform", feePercent: "120" }).success).toBe(false);
    expect(channelSchema.safeParse({ name: "X", kind: "insurance", payoutDays: "400" }).success).toBe(false);
  });
});
