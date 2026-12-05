import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Criptografia de segredos guardados no banco (tokens do Google, e no futuro
 * da Microsoft). AES-256-GCM: confidencialidade e integridade.
 *
 * - A chave (32 bytes, base64) vem de CALENDAR_TOKEN_KEY e só existe no servidor.
 * - `context` entra como dado associado (AAD): o texto cifrado de uma conexão
 *   não decifra se for copiado para outra linha, mesmo por quem tem acesso ao banco.
 * - O prefixo "v1" permite trocar de chave no futuro sem perder o que já existe.
 */
const VERSION = "v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

export function parseTokenKey(base64: string): Buffer {
  const key = Buffer.from(base64, "base64");
  if (key.length !== 32) {
    throw new Error("CALENDAR_TOKEN_KEY precisa ter 32 bytes em base64 (44 caracteres).");
  }
  return key;
}

export function encryptSecret(plaintext: string, key: Buffer, context: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context, "utf8"));
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return `${VERSION}.${iv.toString("base64url")}.${body.toString("base64url")}`;
}

export function decryptSecret(sealed: string, key: Buffer, context: string): string {
  const [version, ivPart, bodyPart] = sealed.split(".");
  if (version !== VERSION || !ivPart || !bodyPart) throw new Error("Segredo em formato desconhecido.");

  const iv = Buffer.from(ivPart, "base64url");
  const body = Buffer.from(bodyPart, "base64url");
  if (iv.length !== IV_BYTES || body.length <= TAG_BYTES) throw new Error("Segredo corrompido.");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from(context, "utf8"));
  decipher.setAuthTag(body.subarray(body.length - TAG_BYTES));
  return Buffer.concat([decipher.update(body.subarray(0, body.length - TAG_BYTES)), decipher.final()]).toString("utf8");
}
