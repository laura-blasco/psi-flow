import { describe, expect, it } from "vitest";

import { contaSugerida, type OpcoesDePagamento } from "./sugestao";

const opcoes: OpcoesDePagamento = {
  contas: [
    { id: "mp", name: "Mercado Pago", is_default: false },
    { id: "nu", name: "Nubank", is_default: true },
  ],
  contaDoCanal: { conexa: "mp", antigo: "arquivada" },
};

describe("contaSugerida", () => {
  it("usa a conta que o pagamento já tem", () => {
    expect(contaSugerida(opcoes, { accountId: "mp", channelId: null })).toBe("mp");
  });
  it("senão a conta do canal", () => {
    expect(contaSugerida(opcoes, { channelId: "conexa" })).toBe("mp");
  });
  it("canal com conta arquivada cai na padrão", () => {
    expect(contaSugerida(opcoes, { channelId: "antigo" })).toBe("nu");
  });
  it("sem canal, a padrão; sem padrão, a primeira", () => {
    expect(contaSugerida(opcoes, {})).toBe("nu");
    expect(contaSugerida({ ...opcoes, contas: [{ id: "x", name: "X", is_default: false }] }, {})).toBe("x");
  });
  it("sem contas, nenhuma", () => {
    expect(contaSugerida({ contas: [], contaDoCanal: {} }, {})).toBeNull();
  });
});
