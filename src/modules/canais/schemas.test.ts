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
    });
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
