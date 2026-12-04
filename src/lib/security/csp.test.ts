import { describe, expect, it } from "vitest";

import { buildContentSecurityPolicy } from "./csp";

describe("Content-Security-Policy", () => {
  const base = { nonce: "abc123", supabaseUrl: "https://xyz.supabase.co" };

  it("em produção não permite eval nem estilos inline sem nonce", () => {
    const csp = buildContentSecurityPolicy({ ...base, isDev: false });
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("libera conexão só com o projeto Supabase configurado", () => {
    const csp = buildContentSecurityPolicy({ ...base, isDev: false });
    expect(csp).toContain("connect-src 'self' https://xyz.supabase.co wss://xyz.supabase.co");
  });
});
