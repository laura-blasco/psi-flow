import { describe, expect, it } from "vitest";

import { phoneToE164Digits, telHref, whatsappHref } from "./contact";
import { patientLinkSchema, patientProfileSchema, patientQuickSchema } from "./schemas";
import { matchesQuery } from "./search";

const id = "11111111-1111-4111-8111-111111111111";

describe("cadastro de paciente", () => {
  it("cadastro rápido só exige o nome", () => {
    expect(patientQuickSchema.parse({ fullName: "  Júlia Prado " })).toEqual({ fullName: "Júlia Prado" });
    expect(patientQuickSchema.safeParse({ fullName: "   " }).success).toBe(false);
  });

  it("perfil: campos vazios viram nulo", () => {
    expect(
      patientProfileSchema.parse({ id, fullName: "Júlia", phone: "", email: "", address: "", summary: "" }),
    ).toEqual({
      id,
      fullName: "Júlia",
      phone: null,
      email: null,
      address: null,
      summary: null,
    });
  });

  it("perfil: normaliza e valida o e-mail", () => {
    expect(patientProfileSchema.parse({ id, fullName: "J", email: " Julia@Exemplo.COM " }).email).toBe(
      "julia@exemplo.com",
    );
    expect(patientProfileSchema.safeParse({ id, fullName: "J", email: "julia@" }).success).toBe(false);
  });

  it("perfil: recusa telefone com letras", () => {
    expect(patientProfileSchema.safeParse({ id, fullName: "J", phone: "ligar depois" }).success).toBe(false);
  });

  it("perfil: exige id válido", () => {
    expect(patientProfileSchema.safeParse({ id: "abc", fullName: "J" }).success).toBe(false);
  });
});

describe("links da paciente", () => {
  const base = { patientId: id, kind: "document", label: "Contrato" };

  it("completa https:// quando falta", () => {
    expect(patientLinkSchema.parse({ ...base, url: "drive.google.com/file/d/abc" }).url).toBe(
      "https://drive.google.com/file/d/abc",
    );
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "ftp://exemplo.com/a",
    "https://",
    "file:///etc/passwd",
  ])("recusa %s", (url) => {
    expect(patientLinkSchema.safeParse({ ...base, url }).success).toBe(false);
  });
});

describe("atalhos de contato", () => {
  it.each([
    ["(11) 99999-0000", "5511999990000"],
    ["11 3333-4444", "551133334444"],
    ["011 99999-0000", "5511999990000"],
    ["+55 (21) 98888-7777", "5521988887777"],
    ["+351 912 345 678", "351912345678"],
    ["5511999990000", "5511999990000"],
  ])("%s vira %s", (entrada, esperado) => {
    expect(phoneToE164Digits(entrada)).toBe(esperado);
  });

  it("não cria link para número incompleto", () => {
    expect(whatsappHref("9999-0000")).toBeNull();
    expect(telHref(null)).toBeNull();
  });

  it("monta os links", () => {
    expect(whatsappHref("(11) 99999-0000")).toBe("https://wa.me/5511999990000");
    expect(telHref("(11) 99999-0000")).toBe("tel:+5511999990000");
  });
});

describe("busca de pacientes", () => {
  it("ignora acentos, caixa e ordem das palavras", () => {
    expect(matchesQuery("Júlia Prado", "julia")).toBe(true);
    expect(matchesQuery("Júlia Prado", "PRADO jul")).toBe(true);
    expect(matchesQuery("Júlia Prado", "maria")).toBe(false);
    expect(matchesQuery("Júlia Prado", "  ")).toBe(true);
  });
});
