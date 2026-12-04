/**
 * Percentuais são guardados em PONTOS-BASE inteiros: 1% = 100, 2,9% = 290.
 * Assim taxas como 2,99% não sofrem com arredondamento de ponto flutuante.
 */
export type BasisPoints = number & { readonly __brand: "BasisPoints" };

/** 100% em pontos-base. */
export const BPS_100 = 10_000;

/** "2,9" ou "2,9%" → 290. Aceita até duas casas decimais, de 0 a 100. Retorna null se inválido. */
export function parsePercentToBps(input: string): BasisPoints | null {
  const cleaned = input.replace(/%|\s/g, "").replace(".", ",");
  if (!/^\d{1,3}(,\d{1,2})?$/.test(cleaned)) return null;
  const [inteiro = "0", fracao = ""] = cleaned.split(",");
  const bps = Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
  return bps <= BPS_100 ? (bps as BasisPoints) : null;
}

/** 290 → "2,9" (para preencher um campo). */
export function bpsToInput(bps: number): string {
  const inteiro = Math.floor(bps / 100);
  const fracao = String(bps % 100)
    .padStart(2, "0")
    .replace(/0+$/, "");
  return fracao ? `${inteiro},${fracao}` : String(inteiro);
}

/** 290 → "2,9%" */
export function formatBps(bps: number): string {
  return `${bpsToInput(bps)}%`;
}
