import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";

import { decryptSecret, encryptSecret, parseTokenKey } from "./token-crypto";

const key = randomBytes(32);

describe("criptografia de tokens", () => {
  it("cifra e decifra com o mesmo contexto", () => {
    const sealed = encryptSecret("1//refresh-token", key, "google:conexao-1");
    expect(sealed.startsWith("v1.")).toBe(true);
    expect(sealed).not.toContain("refresh-token");
    expect(decryptSecret(sealed, key, "google:conexao-1")).toBe("1//refresh-token");
  });

  it("cada cifragem usa um vetor novo", () => {
    expect(encryptSecret("x", key, "c")).not.toBe(encryptSecret("x", key, "c"));
  });

  it("recusa texto copiado para outra conexão", () => {
    const sealed = encryptSecret("segredo", key, "google:conexao-1");
    expect(() => decryptSecret(sealed, key, "google:conexao-2")).toThrow();
  });

  it("recusa chave errada e texto adulterado", () => {
    const sealed = encryptSecret("segredo", key, "c");
    expect(() => decryptSecret(sealed, randomBytes(32), "c")).toThrow();
    const [v, iv, body] = sealed.split(".");
    const flipped = Buffer.from(body!, "base64url");
    flipped[0] = flipped[0]! ^ 1;
    expect(() => decryptSecret(`${v}.${iv}.${flipped.toString("base64url")}`, key, "c")).toThrow();
    expect(() => decryptSecret("v2.a.b", key, "c")).toThrow(/formato/);
  });

  it("exige chave de 32 bytes", () => {
    expect(parseTokenKey(randomBytes(32).toString("base64")).length).toBe(32);
    expect(() => parseTokenKey("curta")).toThrow(/32 bytes/);
  });
});
