/**
 * Pacote na hora de marcar: o cadastro do serviço (ou o pacote já contratado)
 * só pré-preenche encontros e valor; a pessoa pode mudar os dois ali mesmo.
 * Funções puras, sem banco.
 */
import { MAX_OCCURRENCES } from "./recorrencia";

/** Faixa aceita pelo banco (packages.sessions_total). */
export const MIN_PACKAGE_SESSIONS = 1;
export const MAX_PACKAGE_SESSIONS = 100;

/**
 * Quantos atendimentos sugerir no "Repetir" para um pacote: os encontros que
 * sobram (limitado ao teto de uma série). 1 ou menos = não repetir.
 */
export function suggestedRepeatCount(remaining: number): number | null {
  if (!Number.isFinite(remaining) || remaining < 2) return null;
  return Math.min(Math.floor(remaining), MAX_OCCURRENCES);
}

/** Encontros digitados: inteiro na faixa do banco, senão null. */
export function parseSessions(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const n = Number(value);
  return n >= MIN_PACKAGE_SESSIONS && n <= MAX_PACKAGE_SESSIONS ? n : null;
}

export type PackageFit =
  | { ok: true; left: number }
  | { ok: false; reason: "below_used"; used: number }
  | { ok: false; reason: "too_many"; left: number; asked: number };

/**
 * Cabe a marcação no pacote? `total` é o total (talvez editado agora),
 * `usedByOthers` são os encontros já marcados fora desta ação e `asked` os
 * atendimentos que esta ação cria ou altera.
 */
export function packageFit(total: number, usedByOthers: number, asked: number): PackageFit {
  if (total < usedByOthers) return { ok: false, reason: "below_used", used: usedByOthers };
  const left = total - usedByOthers;
  if (asked > left) return { ok: false, reason: "too_many", left, asked };
  return { ok: true, left };
}

/** Mensagem para a pessoa quando não cabe. */
export function packageFitMessage(fit: Exclude<PackageFit, { ok: true }>, total: number): string {
  if (fit.reason === "below_used") {
    return `Este pacote já tem ${fit.used} ${fit.used === 1 ? "encontro marcado" : "encontros marcados"}: o total não pode ser menor que isso.`;
  }
  if (fit.left <= 0) {
    return `Os ${total} encontros deste pacote já foram usados. Aumente os encontros do pacote ou escolha "Novo pacote".`;
  }
  const sobra = fit.left === 1 ? "1 encontro sobrando" : `${fit.left} encontros sobrando`;
  return `O pacote tem ${sobra} e esta marcação usa ${fit.asked}. Aumente os encontros do pacote ou diminua as repetições.`;
}
