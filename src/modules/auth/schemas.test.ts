import { describe, expect, it } from "vitest";

import { safeRedirectPath, signUpSchema } from "./schemas";

describe("cadastro", () => {
  const valido = { fullName: "Ana Souza", email: " Ana@Exemplo.com ", password: "Senha1234X", acceptTerms: "on" };

  it("normaliza o e-mail", () => {
    expect(signUpSchema.parse(valido).email).toBe("ana@exemplo.com");
  });

  it.each([
    ["curta", "Ab1"],
    ["sem maiúscula", "senha12345"],
    ["sem minúscula", "SENHA12345"],
    ["sem número", "SenhaSemNumero"],
  ])("recusa senha %s", (_, password) => {
    expect(signUpSchema.safeParse({ ...valido, password }).success).toBe(false);
  });

  it("exige aceite dos termos", () => {
    expect(signUpSchema.safeParse({ ...valido, acceptTerms: undefined }).success).toBe(false);
  });
});

describe("redirecionamento seguro", () => {
  it.each([
    ["/pacientes", "/pacientes"],
    ["https://malicioso.com", "/painel"],
    ["//malicioso.com", "/painel"],
    ["/\\malicioso.com", "/painel"],
    [undefined, "/painel"],
  ])("%s → %s", (entrada, esperado) => {
    expect(safeRedirectPath(entrada)).toBe(esperado);
  });
});
