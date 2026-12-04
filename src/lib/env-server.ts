import { z } from "zod";

import { parseTokenKey } from "@/lib/security/token-crypto";

/**
 * Variáveis SÓ do servidor (quem usa importa "server-only"), para a integração com agendas externas.
 * Nunca têm prefixo NEXT_PUBLIC_ e nunca chegam ao navegador.
 * Se alguma faltar, a integração fica desligada e a tela explica isso:
 * o resto do app continua funcionando.
 */
const calendarEnvSchema = z.object({
  GOOGLE_CLIENT_ID: z.string().regex(/\.apps\.googleusercontent\.com$/),
  GOOGLE_CLIENT_SECRET: z.string().min(10),
  CALENDAR_TOKEN_KEY: z.string().min(40),
  SUPABASE_SECRET_KEY: z.string().min(20),
});

export type CalendarEnv = {
  googleClientId: string;
  googleClientSecret: string;
  tokenKey: Buffer;
  supabaseSecretKey: string;
};

export type CalendarEnvResult = { ok: true; env: CalendarEnv } | { ok: false; missing: string[] };

export function parseCalendarEnv(source: Record<string, string | undefined>): CalendarEnvResult {
  const result = calendarEnvSchema.safeParse(source);
  if (!result.success) {
    // Só os nomes das variáveis, nunca os valores.
    return { ok: false, missing: [...new Set(result.error.issues.map((i) => String(i.path[0])))] };
  }
  let tokenKey: Buffer;
  try {
    tokenKey = parseTokenKey(result.data.CALENDAR_TOKEN_KEY);
  } catch {
    return { ok: false, missing: ["CALENDAR_TOKEN_KEY"] };
  }
  return {
    ok: true,
    env: {
      googleClientId: result.data.GOOGLE_CLIENT_ID,
      googleClientSecret: result.data.GOOGLE_CLIENT_SECRET,
      tokenKey,
      supabaseSecretKey: result.data.SUPABASE_SECRET_KEY,
    },
  };
}

export function calendarEnv(): CalendarEnvResult {
  return parseCalendarEnv({
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    CALENDAR_TOKEN_KEY: process.env.CALENDAR_TOKEN_KEY,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  });
}
