export type TipoDeConta = "bank" | "wallet" | "cash";

export const TIPO_DE_CONTA: Record<TipoDeConta, { rotulo: string; exemplo: string }> = {
  bank: { rotulo: "Conta em banco", exemplo: "Ex.: Nubank PJ, Itaú" },
  wallet: { rotulo: "Carteira digital", exemplo: "Ex.: Mercado Pago, PicPay" },
  cash: { rotulo: "Dinheiro (caixa)", exemplo: "Ex.: Dinheiro no consultório" },
};

export function tipoDeConta(valor: string): TipoDeConta {
  return valor === "wallet" || valor === "cash" ? valor : "bank";
}
