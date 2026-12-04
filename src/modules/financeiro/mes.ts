import { z } from "zod";

/**
 * Um mês do calendário no fuso do espaço de trabalho.
 * O resumo financeiro sempre olha um mês inteiro: de 00:00 do dia 1 até 00:00 do
 * dia 1 seguinte, no fuso do espaço (padrão America/Sao_Paulo), não em UTC.
 */
export type Mes = { ano: number; mes: number };

const mesSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .transform((v): Mes => ({ ano: Number(v.slice(0, 4)), mes: Number(v.slice(5, 7)) }))
  .refine((m) => m.ano >= 2000 && m.ano <= 2100);

/** "2026-12" → { ano: 2026, mes: 12 }; qualquer outra coisa → null. */
export function parseMes(valor: unknown): Mes | null {
  const r = mesSchema.safeParse(valor);
  return r.success ? r.data : null;
}

/** { ano: 2026, mes: 3 } → "2026-03" (para a URL). */
export function mesParaTexto(m: Mes): string {
  return `${m.ano}-${String(m.mes).padStart(2, "0")}`;
}

export function somarMeses(m: Mes, delta: number): Mes {
  const indice = m.ano * 12 + (m.mes - 1) + delta;
  return { ano: Math.floor(indice / 12), mes: (indice % 12) + 1 };
}

/** Partes da data e hora locais de um instante, no fuso pedido. */
function partesLocais(instante: Date, timeZone: string) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instante);
  const n = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value);
  return { ano: n("year"), mes: n("month"), dia: n("day"), hora: n("hour"), minuto: n("minute"), segundo: n("second") };
}

/** Diferença, em ms, entre a hora local do fuso e UTC naquele instante (São Paulo: −3h). */
function deslocamento(instante: Date, timeZone: string): number {
  const p = partesLocais(instante, timeZone);
  const comoUtc = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo);
  return comoUtc - Math.floor(instante.getTime() / 1000) * 1000;
}

/** Instante em que começa o dia 1 do mês, à meia-noite local. */
function inicioDoMes(m: Mes, timeZone: string): Date {
  const meiaNoiteUtc = Date.UTC(m.ano, m.mes - 1, 1);
  let instante = meiaNoiteUtc - deslocamento(new Date(meiaNoiteUtc), timeZone);
  // Confere de novo: se houver horário de verão na virada, o deslocamento muda.
  instante = meiaNoiteUtc - deslocamento(new Date(instante), timeZone);
  return new Date(instante);
}

export type LimitesDoMes = {
  /** Primeiro instante do mês (inclusivo). */
  inicio: Date;
  /** Primeiro instante do mês seguinte (exclusivo). */
  fim: Date;
  /** Datas (sem hora) para colunas `date`: primeiro dia do mês e primeiro do mês seguinte. */
  primeiroDia: string;
  primeiroDiaSeguinte: string;
};

export function limitesDoMes(m: Mes, timeZone: string): LimitesDoMes {
  const seguinte = somarMeses(m, 1);
  return {
    inicio: inicioDoMes(m, timeZone),
    fim: inicioDoMes(seguinte, timeZone),
    primeiroDia: `${mesParaTexto(m)}-01`,
    primeiroDiaSeguinte: `${mesParaTexto(seguinte)}-01`,
  };
}

/** O mês em que `agora` cai, no fuso do espaço. */
export function mesAtual(timeZone: string, agora: Date = new Date()): Mes {
  const p = partesLocais(agora, timeZone);
  return { ano: p.ano, mes: p.mes };
}

/** Um instante (ISO) cai dentro do mês? */
export function noMes(iso: string | null | undefined, limites: LimitesDoMes): boolean {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return t >= limites.inicio.getTime() && t < limites.fim.getTime();
}

/** Uma data sem hora ("2026-12-15") cai dentro do mês? */
export function dataNoMes(data: string | null | undefined, limites: LimitesDoMes): boolean {
  if (!data) return false;
  return data >= limites.primeiroDia && data < limites.primeiroDiaSeguinte;
}

const nomeDoMes = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

/** { ano: 2026, mes: 12 } → "dezembro de 2026" */
export function rotuloDoMes(m: Mes): string {
  return nomeDoMes.format(new Date(Date.UTC(m.ano, m.mes - 1, 15)));
}
