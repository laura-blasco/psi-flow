import { instantToZoned } from "@/modules/agenda/time";

import type { Movimento } from "./saldos";

/** Linhas como vêm do banco: só dinheiro, datas e conta. */
export type AtendimentoPago = {
  id: string;
  paid_at: string;
  net_cents: number;
  account_id: string | null;
  reconciled_at: string | null;
};
export type PacotePago = AtendimentoPago;
export type LancamentoComConta = {
  id: string;
  direction: "in" | "out";
  amount_cents: number;
  occurred_on: string;
  account_id: string | null;
  reconciled_at: string | null;
};

/**
 * Junta atendimentos pagos, pacotes pagos e lançamentos avulsos numa lista só de
 * movimentos. Atendimento de pacote (valor zero) não vira movimento.
 */
export function montarMovimentos(
  dados: {
    atendimentos: readonly AtendimentoPago[];
    pacotes: readonly PacotePago[];
    lancamentos: readonly LancamentoComConta[];
  },
  timeZone: string,
): Movimento[] {
  const out: Movimento[] = [];
  for (const a of dados.atendimentos) {
    if (a.net_cents <= 0) continue;
    out.push({
      id: a.id,
      origem: "atendimento",
      contaId: a.account_id,
      direcao: "in",
      valor: a.net_cents,
      dia: instantToZoned(a.paid_at, timeZone).date,
      conferido: a.reconciled_at !== null,
    });
  }
  for (const p of dados.pacotes) {
    if (p.net_cents <= 0) continue;
    out.push({
      id: p.id,
      origem: "pacote",
      contaId: p.account_id,
      direcao: "in",
      valor: p.net_cents,
      dia: instantToZoned(p.paid_at, timeZone).date,
      conferido: p.reconciled_at !== null,
    });
  }
  for (const l of dados.lancamentos) {
    out.push({
      id: l.id,
      origem: "avulso",
      contaId: l.account_id,
      direcao: l.direction,
      valor: l.amount_cents,
      dia: l.occurred_on,
      conferido: l.reconciled_at !== null,
    });
  }
  return out;
}
