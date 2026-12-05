import { describe, expect, it } from "vitest";

import { completudePerfil, iniciais, instagramHref, siteCurto, type PerfilParaCompletude } from "./completude";
import { perfilSchema } from "./schemas";

const base = { fullName: "Maria Fernanda Lima", workspaceName: "Consultório Maria", timezone: "America/Sao_Paulo" };

const vazio: PerfilParaCompletude = {
  professional_title: null,
  council_registration: null,
  specialties: null,
  approach: null,
  bio: null,
  phone: null,
  contact_email: null,
  pix_key: null,
};

describe("formulário do perfil", () => {
  it("só nome, consultório e fuso são obrigatórios; vazios viram nulo", () => {
    const r = perfilSchema.parse({ ...base, bio: "  ", phone: "", website: "", instagram: "" });
    expect(r.bio).toBeNull();
    expect(r.phone).toBeNull();
    expect(r.website).toBeNull();
    expect(r.instagram).toBeNull();
    expect(perfilSchema.safeParse({ ...base, fullName: " " }).success).toBe(false);
    expect(perfilSchema.safeParse({ ...base, workspaceName: "" }).success).toBe(false);
  });

  it("aceita só fusos do Brasil", () => {
    expect(perfilSchema.safeParse({ ...base, timezone: "America/Manaus" }).success).toBe(true);
    expect(perfilSchema.safeParse({ ...base, timezone: "Europe/Lisbon" }).success).toBe(false);
  });

  it("Instagram guarda só o usuário, de @, nome ou link", () => {
    expect(perfilSchema.parse({ ...base, instagram: "@maria.psi" }).instagram).toBe("maria.psi");
    expect(perfilSchema.parse({ ...base, instagram: "https://www.instagram.com/maria.psi/?hl=pt" }).instagram).toBe(
      "maria.psi",
    );
    expect(perfilSchema.safeParse({ ...base, instagram: "maria psi" }).success).toBe(false);
  });

  it("site ganha https e recusa outros protocolos", () => {
    expect(perfilSchema.parse({ ...base, website: "mariapsi.com.br" }).website).toBe("https://mariapsi.com.br");
    expect(perfilSchema.safeParse({ ...base, website: "javascript:alert(1)" }).success).toBe(false);
  });

  it("valida telefone e e-mail de contato", () => {
    expect(perfilSchema.parse({ ...base, contactEmail: " Maria@Exemplo.COM " }).contactEmail).toBe("maria@exemplo.com");
    expect(perfilSchema.safeParse({ ...base, contactEmail: "maria" }).success).toBe(false);
    expect(perfilSchema.safeParse({ ...base, phone: "liga pra mim" }).success).toBe(false);
    expect(perfilSchema.parse({ ...base, phone: "(11) 98888-7777" }).phone).toBe("(11) 98888-7777");
  });

  it("respeita os limites de tamanho", () => {
    expect(perfilSchema.safeParse({ ...base, bio: "a".repeat(1001) }).success).toBe(false);
    expect(perfilSchema.safeParse({ ...base, councilRegistration: "a".repeat(41) }).success).toBe(false);
  });
});

describe("completude do perfil", () => {
  it("perfil inexistente: nada feito, começa pelo registro", () => {
    expect(completudePerfil(null)).toEqual({
      feitos: 0,
      total: 6,
      proximaDica: "Informe seu registro no conselho (CRP).",
    });
  });

  it("especialidade OU abordagem contam como um item; espaços não contam", () => {
    const r = completudePerfil({ ...vazio, council_registration: "CRP 06/1", approach: "TCC", phone: "  " });
    expect(r.feitos).toBe(2);
    expect(r.proximaDica).toBe("Diga como você se apresenta, ex.: Psicóloga clínica.");
  });

  it("tudo preenchido: sem próxima dica", () => {
    const cheio = Object.fromEntries(Object.keys(vazio).map((k) => [k, "x"])) as PerfilParaCompletude;
    expect(completudePerfil(cheio)).toEqual({ feitos: 6, total: 6, proximaDica: null });
  });
});

describe("auxiliares de exibição", () => {
  it("iniciais do nome", () => {
    expect(iniciais("Maria Fernanda Lima")).toBe("ML");
    expect(iniciais(" ana ")).toBe("A");
    expect(iniciais("")).toBe("S");
  });

  it("links de Instagram e site", () => {
    expect(instagramHref("maria.psi")).toBe("https://instagram.com/maria.psi");
    expect(instagramHref(null)).toBeNull();
    expect(siteCurto("https://mariapsi.com.br/")).toBe("mariapsi.com.br");
  });
});
