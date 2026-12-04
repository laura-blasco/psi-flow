import { describe, expect, it } from "vitest";

import { parsePublicEnv, siteUrl } from "./env";

describe("variáveis de ambiente", () => {
  it("aceita configuração válida", () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://xyz.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abcdefghijklmnop",
    });
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("https://xyz.supabase.co");
  });

  it("falha com mensagem clara, sem expor valores", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "segredo-curto" })).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/,
    );
  });
});

describe("endereço do site", () => {
  it.each([
    [{ NEXT_PUBLIC_SITE_URL: "https://app.sincro.com.br/" }, "https://app.sincro.com.br"],
    [{ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "sincro.vercel.app" }, "https://sincro.vercel.app"],
    [
      { VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "sincro-git-x.vercel.app", VERCEL_URL: "sincro-abc.vercel.app" },
      "https://sincro-git-x.vercel.app",
    ],
    [{}, "http://localhost:3000"],
  ])("%j → %s", (source, esperado) => {
    expect(siteUrl(source)).toBe(esperado);
  });
});
