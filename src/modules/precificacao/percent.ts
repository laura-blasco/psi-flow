/**
 * Percentuais são guardados em PONTOS-BASE inteiros (1% = 100 pb),
 * para nunca depender de número com casas decimais nos cálculos.
 */
export const BP_100 = 10_000;

/**
 * Converte o que a pessoa digitou para pontos-base.
 * Aceita "6", "6,5", "6,25", "6.5" e "6%". Retorna null se inválido ou acima de 100%.
 */
export function parsePercent(input: string): number | null {
  const cleaned = input.replace(/%|\s/g, "").replace(".", ",");
  if (!/^\d{1,3}(,\d{1,2})?$/.test(cleaned)) return null;
  const [inteiro = "0", fracao = ""] = cleaned.split(",");
  const bp = Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
  return bp > BP_100 ? null : bp;
}

const pct = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** 650 → "6,5%" */
export function formatPercent(bp: number): string {
  return `${pct.format(bp / 100)}%`;
}
