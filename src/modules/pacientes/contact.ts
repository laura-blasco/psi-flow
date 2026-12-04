/**
 * Atalhos de contato a partir do telefone digitado livremente.
 * Números brasileiros com DDD (10 ou 11 dígitos) ganham o código do país 55.
 */
export function phoneToE164Digits(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const international = phone.trim().startsWith("+");
  const digits = phone.replace(/\D/g, "");
  if (international) return digits.length >= 8 && digits.length <= 15 ? digits : null;
  const semZero = digits.replace(/^0+/, "");
  if (semZero.length === 10 || semZero.length === 11) return `55${semZero}`;
  if (semZero.length === 12 || semZero.length === 13) return semZero.startsWith("55") ? semZero : null;
  return null;
}

export function whatsappHref(phone: string | null | undefined): string | null {
  const digits = phoneToE164Digits(phone);
  return digits ? `https://wa.me/${digits}` : null;
}

export function telHref(phone: string | null | undefined): string | null {
  const digits = phoneToE164Digits(phone);
  return digits ? `tel:+${digits}` : null;
}
