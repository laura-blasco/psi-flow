import { describe, expect, it } from "vitest";

import { destinationAfterConfirm, forgotPasswordSchema, invalidLinkNotice, resetPasswordSchema } from "./recovery";

describe("esqueci a senha", () => {
  it("normaliza o e-mail", () => {
    expect(forgotPasswordSchema.parse({ email: " Ana@Exemplo.com " }).email).toBe("ana@exemplo.com");
  });

  it("recusa e-mail inválido", () => {
    expect(forgotPasswordSchema.safeParse({ email: "ana" }).success).toBe(false);
  });
});

describe("nova senha", () => {
  it("aceita senha forte confirmada", () => {
    expect(resetPasswordSchema.safeParse({ password: "Senha1234X", confirmPassword: "Senha1234X" }).success).toBe(true);
  });

  it("exige as mesmas regras do cadastro", () => {
    expect(resetPasswordSchema.safeParse({ password: "senha12345", confirmPassword: "senha12345" }).success).toBe(
      false,
    );
  });

  it("aponta a confirmação diferente", () => {
    const r = resetPasswordSchema.safeParse({ password: "Senha1234X", confirmPassword: "Senha1234Y" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });
});

describe("destino do link do e-mail", () => {
  it.each([
    [{ type: "recovery" }, "/redefinir-senha", "recuperacao-invalida"],
    [{ tipo: "recuperacao" }, "/redefinir-senha", "recuperacao-invalida"],
    [{ type: "signup" }, "/painel", "link-invalido"],
    [{}, "/painel", "link-invalido"],
  ])("%j", (params, destino, aviso) => {
    expect(destinationAfterConfirm(params)).toBe(destino);
    expect(invalidLinkNotice(params)).toBe(aviso);
  });
});
