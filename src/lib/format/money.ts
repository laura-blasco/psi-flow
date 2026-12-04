/**
 * Dinheiro é sempre guardado e calculado em CENTAVOS inteiros.
 * Nunca use número com casas decimais para valores: 0.1 + 0.2 !== 0.3.
 */
export type Cents = number & { readonly __brand: "Cents" };

export function cents(value: number): Cents {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Valor em centavos precisa ser inteiro: ${value}`);
  }
  return value as Cents;
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 15000 → "R$ 150,00" */
export function formatBRL(value: Cents): string {
  return brl.format(value / 100).replace(/ /g, " ");
}

/**
 * Converte o que a pessoa digitou para centavos.
 * Aceita "150", "150,5", "150,50", "1.500,00", "R$ 1.500,00". Retorna null se inválido.
 */
export function parseBRL(input: string): Cents | null {
  const cleaned = input.replace(/R\$|\s/g, "");
  if (!/^-?\d{1,3}(\.\d{3})*(,\d{1,2})?$|^-?\d+(,\d{1,2})?$/.test(cleaned)) return null;

  const negative = cleaned.startsWith("-");
  const [inteiro = "0", fracao = ""] = cleaned.replace("-", "").replace(/\./g, "").split(",");
  const total = Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
  return cents(negative ? -total : total);
}

/** Aplica um percentual (ex.: taxa de 2,9%) arredondando para o centavo mais próximo. */
export function percentOf(value: Cents, percent: number): Cents {
  return cents(Math.round((value * percent) / 100));
}

/** 15000 → "150,00" (para preencher um campo de formulário). */
export function centsToInput(value: number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const negative = value < 0;
  const abs = Math.abs(value);
  const inteiro = Math.floor(abs / 100).toLocaleString("pt-BR");
  const fracao = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${inteiro},${fracao}`;
}
