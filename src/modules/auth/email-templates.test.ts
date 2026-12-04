import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "supabase/templates");
const read = (name: string) => readFileSync(join(dir, name), "utf8");

/**
 * Os links usam token_hash (e não {{ .ConfirmationURL }}) para funcionar mesmo quando
 * o e-mail é aberto em outro navegador ou no navegador interno do app de e-mail:
 * o fluxo PKCE padrão exige o mesmo navegador em que o pedido foi feito.
 */
describe("modelos de e-mail do Supabase Auth", () => {
  it.each([
    ["confirmacao.html", "email"],
    ["recuperacao.html", "recovery"],
    ["troca-de-email.html", "email_change"],
  ])("%s aponta para /auth/confirmar com token_hash e type=%s", (file, type) => {
    const html = read(file);
    const link = `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=${type}`;
    expect(html).toContain(`href="${link}"`);
    expect(html).not.toContain("ConfirmationURL");
  });

  it.each(["confirmacao.html", "recuperacao.html", "troca-de-email.html", "senha-alterada.html"])(
    "%s está em português e não usa recursos que clientes de e-mail bloqueiam",
    (file) => {
      const html = read(file);
      expect(html).toContain('<html lang="pt-BR">');
      expect(html).not.toMatch(/<script|<link |<style/i);
    },
  );
});
