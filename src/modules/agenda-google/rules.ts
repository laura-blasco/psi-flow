import type { BusyBlock } from "./types";

/**
 * Junta e recorta horários ocupados vindos da agenda externa: ordena, une
 * blocos que se tocam ou se sobrepõem e corta no intervalo pedido.
 */
export function normalizeBusy(blocks: BusyBlock[], from: Date, to: Date): BusyBlock[] {
  const clipped = blocks
    .map((b) => ({
      start: new Date(Math.max(b.start.getTime(), from.getTime())),
      end: new Date(Math.min(b.end.getTime(), to.getTime())),
    }))
    .filter((b) => b.end.getTime() > b.start.getTime())
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  const merged: BusyBlock[] = [];
  for (const block of clipped) {
    const last = merged[merged.length - 1];
    if (last && block.start.getTime() <= last.end.getTime()) {
      if (block.end.getTime() > last.end.getTime()) last.end = block.end;
    } else {
      merged.push({ ...block });
    }
  }
  return merged;
}

/** Espera antes de tentar de novo um envio que falhou: 1, 2, 4… minutos, até 6 h. */
export function retryDelayMinutes(attempts: number): number {
  return Math.min(2 ** Math.max(0, attempts - 1), 360);
}
