import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";

import { parseCalendarEnv } from "./env-server";

const valid = {
  GOOGLE_CLIENT_ID: "123-abc.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "GOCSPX-segredo-de-teste",
  CALENDAR_TOKEN_KEY: randomBytes(32).toString("base64"),
  SUPABASE_SECRET_KEY: "sb_secret_abcdefghijklmnopqrstuvwxyz",
};

describe("variáveis da integração de agenda", () => {
  it("aceita configuração completa", () => {
    const result = parseCalendarEnv(valid);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.env.tokenKey.length).toBe(32);
  });

  it("lista só os nomes que faltam, sem valores", () => {
    const result = parseCalendarEnv({ ...valid, GOOGLE_CLIENT_SECRET: undefined, SUPABASE_SECRET_KEY: "" });
    expect(result).toEqual({ ok: false, missing: ["GOOGLE_CLIENT_SECRET", "SUPABASE_SECRET_KEY"] });
  });

  it("recusa chave de criptografia com tamanho errado", () => {
    const result = parseCalendarEnv({
      ...valid,
      CALENDAR_TOKEN_KEY: randomBytes(16).toString("base64") + "xxxxxxxxxxxxxxxxxx",
    });
    expect(result).toEqual({ ok: false, missing: ["CALENDAR_TOKEN_KEY"] });
  });
});
