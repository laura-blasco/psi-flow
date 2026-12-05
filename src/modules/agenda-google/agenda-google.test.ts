import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import { buildEventBody, eventSummary, externalEventId, initials, shouldExistExternally } from "./event-content";
import { GoogleApiError, googleCalendarApi } from "./google/calendar-api";
import {
  buildAuthorizationUrl,
  emailFromIdToken,
  exchangeCode,
  GOOGLE_SCOPES,
  GoogleOAuthError,
  pkceChallenge,
  refreshAccessToken,
} from "./google/oauth";
import { googleRedirectUri, openOAuthState, sealOAuthState } from "./oauth-state";
import { normalizeBusy, retryDelayMinutes } from "./rules";
import { calendarPreferencesSchema } from "./schemas";
import type { AppointmentForCalendar } from "./types";

const appt: AppointmentForCalendar = {
  id: "a1",
  startsAt: "2026-12-10T13:00:00+00:00",
  endsAt: "2026-12-10T13:50:00+00:00",
  status: "scheduled",
  modality: "in_person",
  patientName: "Júlia da Silva Prado",
  officeName: "Sala Centro",
};

function jsonResponse(status: number, body: unknown) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("conteúdo do evento no Google (privacidade)", () => {
  it("por padrão não envia nada da paciente", () => {
    const body = buildEventBody(appt, { titleMode: "generic", timeZone: "America/Sao_Paulo", appUrl: "https://x.app" });
    expect(body.summary).toBe("Atendimento");
    expect(JSON.stringify(body)).not.toMatch(/Júlia|Prado|Silva/);
    expect(body.visibility).toBe("private");
    expect(body.location).toBe("Sala Centro");
    expect(body.start).toEqual({ dateTime: "2026-12-10T13:00:00.000Z", timeZone: "America/Sao_Paulo" });
    expect(body.description).toBe("Marcado no Sincro. Detalhes em https://x.app/agenda");
  });

  it("com iniciais, só as iniciais (sem conectivos)", () => {
    expect(eventSummary(appt, "initials")).toBe("Atendimento · J. P.");
    expect(eventSummary({ ...appt, modality: "online" }, "initials")).toBe("Atendimento online · J. P.");
    expect(initials("ana")).toBe("A.");
    expect(initials("  Élida   de  Souza ")).toBe("É. S.");
    expect(initials("   ")).toBe("");
  });

  it("consulta avulsa nunca leva o título livre", () => {
    expect(eventSummary({ ...appt, patientName: null }, "initials")).toBe("Atendimento");
  });

  it("online não leva local", () => {
    const body = buildEventBody({ ...appt, modality: "online" }, { titleMode: "generic", timeZone: "UTC", appUrl: "" });
    expect(body.location).toBeUndefined();
    expect(body.summary).toBe("Atendimento online");
  });

  it("id do evento é aceito pelo Google (base32hex) e estável", () => {
    const id = externalEventId("0B5E8F4A-1C2D-4E3F-9A8B-7C6D5E4F3A2B");
    expect(id).toMatch(/^[a-v0-9]{5,1024}$/);
    expect(id).toBe(externalEventId("0b5e8f4a-1c2d-4e3f-9a8b-7c6d5e4f3a2b"));
  });

  it("cancelado ou apagado sai do Google; realizado e falta ficam", () => {
    expect(shouldExistExternally(null)).toBe(false);
    expect(shouldExistExternally({ status: "cancelled" })).toBe(false);
    expect(shouldExistExternally({ status: "done" })).toBe(true);
    expect(shouldExistExternally({ status: "no_show" })).toBe(true);
  });
});

describe("OAuth do Google", () => {
  it("pede só os escopos mínimos, offline, com PKCE", () => {
    const url = new URL(
      buildAuthorizationUrl({ clientId: "id", redirectUri: "https://x.app/cb", state: "st", codeChallenge: "ch" }),
    );
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("scope")?.split(" ").sort()).toEqual(
      ["email", "openid", GOOGLE_SCOPES.appCalendar, GOOGLE_SCOPES.freeBusy].sort(),
    );
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("state")).toBe("st");
    expect(url.searchParams.get("scope")).not.toMatch(/auth\/calendar(\s|$)|calendar\.events\b|readonly/);
  });

  it("desafio PKCE segue a RFC 7636", () => {
    expect(pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });

  it("troca o código e calcula a validade", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, { access_token: "ya29", expires_in: 3599, refresh_token: "1//r", scope: "a b" }),
    );
    const now = new Date("2026-12-04T12:00:00Z");
    const tokens = await exchangeCode(
      { clientId: "c", clientSecret: "s", redirectUri: "r", code: "x", codeVerifier: "v" },
      fetchImpl,
      now,
    );
    expect(tokens).toMatchObject({ accessToken: "ya29", refreshToken: "1//r", scopes: ["a", "b"] });
    expect(tokens.expiresAt.toISOString()).toBe("2026-12-04T12:59:59.000Z");
    const body = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body as URLSearchParams;
    expect(body.get("code_verifier")).toBe("v");
  });

  it("erro do Google vira só o código, sem detalhes", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(400, { error: "invalid_grant", error_description: "Token…" }));
    await expect(
      refreshAccessToken({ clientId: "c", clientSecret: "s", refreshToken: "r" }, fetchImpl),
    ).rejects.toEqual(new GoogleOAuthError("invalid_grant", 400));
  });

  it("lê o e-mail do id_token", () => {
    const payload = Buffer.from(JSON.stringify({ email: "ana@gmail.com" })).toString("base64url");
    expect(emailFromIdToken(`h.${payload}.s`)).toBe("ana@gmail.com");
    expect(emailFromIdToken("lixo")).toBeNull();
    expect(emailFromIdToken(null)).toBeNull();
  });
});

describe("cookie de ida e volta ao Google", () => {
  const key = randomBytes(32);
  const sealed = sealOAuthState({ state: "abc", verifier: "ver", userId: "u1" }, key, 1_000);

  it("aceita o retorno legítimo", () => {
    expect(openOAuthState(sealed, { state: "abc", userId: "u1" }, key, 2_000)).toEqual({ verifier: "ver" });
  });

  it("recusa state diferente, outra usuária, expirado ou adulterado", () => {
    expect(openOAuthState(sealed, { state: "abd", userId: "u1" }, key, 2_000)).toBeNull();
    expect(openOAuthState(sealed, { state: "abc", userId: "u2" }, key, 2_000)).toBeNull();
    expect(openOAuthState(sealed, { state: "abc", userId: "u1" }, key, 1_000 + 601_000)).toBeNull();
    expect(openOAuthState(`${sealed}x`, { state: "abc", userId: "u1" }, key, 2_000)).toBeNull();
    expect(openOAuthState(undefined, { state: "abc", userId: "u1" }, key)).toBeNull();
    expect(openOAuthState(sealed, { state: null, userId: "u1" }, key)).toBeNull();
  });

  it("endereço de retorno", () => {
    expect(googleRedirectUri("https://sincro.app")).toBe("https://sincro.app/api/integracoes/google/retorno");
  });
});

describe("API do Google Agenda", () => {
  it("cria evento com id próprio, sem convidar ninguém", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, { etag: '"1"' }));
    const api = googleCalendarApi("tok", fetchImpl);
    const body = buildEventBody(appt, { titleMode: "generic", timeZone: "UTC", appUrl: "" });
    await expect(api.insertEvent("cal@group", { ...body, id: "sincroabc" })).resolves.toEqual({ etag: '"1"' });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://www.googleapis.com/calendar/v3/calendars/cal%40group/events?sendUpdates=none");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer tok");
  });

  it("erro traz só status e motivo", async () => {
    const api = googleCalendarApi("tok", async () =>
      jsonResponse(409, { error: { errors: [{ reason: "duplicate" }] } }),
    );
    const error = await api.deleteEvent("c", "e").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GoogleApiError);
    expect((error as GoogleApiError).code).toBe("http_409");
    expect((error as GoogleApiError).reason).toBe("duplicate");
  });

  it("free/busy lê só a agenda principal", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, {
        calendars: { primary: { busy: [{ start: "2026-12-10T12:00:00Z", end: "2026-12-10T13:00:00Z" }] } },
      }),
    );
    const blocks = await googleCalendarApi("tok", fetchImpl).freeBusy(new Date(0), new Date(1));
    expect(blocks).toEqual([{ start: new Date("2026-12-10T12:00:00Z"), end: new Date("2026-12-10T13:00:00Z") }]);
    const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.parse(init.body as string).items).toEqual([{ id: "primary" }]);
  });

  it("DELETE com 204 não quebra", async () => {
    await expect(
      googleCalendarApi("t", async () => new Response(null, { status: 204 })).deleteEvent("c", "e"),
    ).resolves.toBeUndefined();
  });
});

describe("regras de sincronização", () => {
  const d = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 10, h, m));

  it("junta blocos sobrepostos e recorta no intervalo", () => {
    expect(
      normalizeBusy(
        [
          { start: d(14), end: d(15) },
          { start: d(8), end: d(10) },
          { start: d(9), end: d(11) },
          { start: d(11), end: d(12) },
          { start: d(20), end: d(23) },
        ],
        d(9),
        d(21),
      ),
    ).toEqual([
      { start: d(9), end: d(12) },
      { start: d(14), end: d(15) },
      { start: d(20), end: d(21) },
    ]);
  });

  it("descarta blocos fora do intervalo", () => {
    expect(normalizeBusy([{ start: d(1), end: d(2) }], d(9), d(10))).toEqual([]);
  });

  it("espera cresce até 6 horas", () => {
    expect([1, 2, 3, 10, 50].map(retryDelayMinutes)).toEqual([1, 2, 4, 360, 360]);
  });

  it("preferências validadas no servidor", () => {
    expect(calendarPreferencesSchema.parse({ titleMode: "initials", busyEnabled: "on" })).toEqual({
      titleMode: "initials",
      pushEnabled: false,
      busyEnabled: true,
    });
    expect(calendarPreferencesSchema.safeParse({ titleMode: "full_name" }).success).toBe(false);
  });
});
