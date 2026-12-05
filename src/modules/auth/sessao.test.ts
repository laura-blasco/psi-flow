import { describe, expect, it } from "vitest";

import { desfechoBuscaEspaco, isSupabaseAuthCookie, ROTA_SAIR } from "./sessao";

describe("sessão sem espaço de trabalho", () => {
  it("segue quando encontra o espaço", () => {
    expect(desfechoBuscaEspaco({ erro: false, temEspaco: true })).toBe("ok");
  });

  it("manda para o login quando a conta não tem espaço (ex.: conta apagada)", () => {
    expect(desfechoBuscaEspaco({ erro: false, temEspaco: false })).toBe("sair");
  });

  it("trata erro de banco como falha, sem deslogar", () => {
    expect(desfechoBuscaEspaco({ erro: true, temEspaco: false })).toBe("falha");
  });

  it("a rota de saída leva o aviso", () => {
    expect(ROTA_SAIR).toBe("/auth/sair?aviso=sessao-encerrada");
  });
});

describe("cookies de sessão do Supabase", () => {
  it.each(["sb-abc-auth-token", "sb-abc-auth-token.0", "sb-abc-auth-token.12", "sb-abc-auth-token-code-verifier"])(
    "reconhece %s",
    (nome) => expect(isSupabaseAuthCookie(nome)).toBe(true),
  );

  it.each(["sb-abc", "outro-cookie", "sb--auth-token-x", "__session"])("ignora %s", (nome) =>
    expect(isSupabaseAuthCookie(nome)).toBe(false),
  );
});
