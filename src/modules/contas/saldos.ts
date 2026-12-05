import { cents, formatBRL, type Cents } from "@/lib/format/money";

/**
 * Contas (bancos, carteiras digitais e dinheiro em caixa) e conciliação. Tudo opcional:
 * sem conta cadastrada, o financeiro funciona como sempre.
 *
 * Regras:
 * - Movimento é dinheiro que de fato entrou ou saiu: atendimento PAGO (valor líquido, o que
 *   cai na conta depois da taxa do canal), pacote PAGO (líquido) e lançamento avulso.
 *   Consulta de pacote tem valor zero e não vira movimento (o dinheiro está no pacote).
 * - Saldo de uma conta num dia = saldo inicial + entradas − saídas com data entre o dia do
 *   saldo inicial e esse dia (inclusive). Movimento anterior ao saldo inicial não soma: ele
 *   já está dentro do saldo informado.
 * - Lançamento avulso com data futura aparece no extrato como previsto, mas não entra no
 *   saldo de hoje.
 * - "A conferir" = movimento com conta, já acontecido, ainda não marcado como conferido.
 */

export type OrigemDoMovimento = "atendimento" | "pacote" | "avulso";

export type Movimento = {
  id: string;
  origem: OrigemDoMovimento;
  contaId: string | null;
  direcao: "in" | "out";
  /** Sempre positivo, em centavos. */
  valor: number;
  /** Dia do calendário no fuso do espaço ("2026-12-05"). */
  dia: string;
  conferido: boolean;
};

export type ContaParaSaldo = {
  id: string;
  opening_balance_cents: number;
  opening_on: string;
};

const sinal = (m: Movimento) => (m.direcao === "in" ? m.valor : -m.valor);

/** O movimento entra no saldo desta conta até `ateDia` (inclusive)? */
function contaNoSaldo(conta: ContaParaSaldo, m: Movimento, ateDia: string): boolean {
  return m.contaId === conta.id && m.dia >= conta.opening_on && m.dia <= ateDia;
}

/** Saldo ao fim do dia `ateDia`. Antes do saldo inicial, é o próprio saldo inicial. */
export function saldoEm(conta: ContaParaSaldo, movimentos: readonly Movimento[], ateDia: string): Cents {
  let total = conta.opening_balance_cents;
  for (const m of movimentos) if (contaNoSaldo(conta, m, ateDia)) total += sinal(m);
  return cents(total);
}

export type ResumoDaConta = {
  saldoHoje: Cents;
  entradasNoPeriodo: Cents;
  saidasNoPeriodo: Cents;
  /** Movimentos já acontecidos e ainda não conferidos (qualquer data). */
  aConferir: number;
  /** Movimentos do período. */
  quantidadeNoPeriodo: number;
};

/**
 * Resumo de cada conta: saldo hoje e o que entrou/saiu no período [inicio, fimExclusivo).
 * `movimentos` pode trazer de todas as contas; cada uma pega só os seus.
 */
export function resumoDaConta(
  conta: ContaParaSaldo,
  movimentos: readonly Movimento[],
  periodo: { inicio: string; fimExclusivo: string },
  hoje: string,
): ResumoDaConta {
  let entradas = 0;
  let saidas = 0;
  let aConferir = 0;
  let quantidade = 0;
  for (const m of movimentos) {
    if (m.contaId !== conta.id) continue;
    if (m.dia <= hoje && !m.conferido) aConferir += 1;
    if (m.dia >= periodo.inicio && m.dia < periodo.fimExclusivo) {
      quantidade += 1;
      if (m.direcao === "in") entradas += m.valor;
      else saidas += m.valor;
    }
  }
  return {
    saldoHoje: saldoEm(conta, movimentos, hoje),
    entradasNoPeriodo: cents(entradas),
    saidasNoPeriodo: cents(saidas),
    aConferir,
    quantidadeNoPeriodo: quantidade,
  };
}

/** Dia anterior a um "AAAA-MM-DD". */
export function diaAnterior(dia: string): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export type LinhaDoExtrato<M extends Movimento> = M & {
  /** Saldo da conta logo depois deste movimento (null = não soma: futuro ou antes do saldo inicial). */
  saldoDepois: Cents | null;
};

export type Extrato<M extends Movimento> = {
  saldoInicial: Cents;
  saldoFinal: Cents;
  entradas: Cents;
  saidas: Cents;
  conferidos: number;
  /** Do mais antigo para o mais recente, com o saldo corrido. */
  linhas: LinhaDoExtrato<M>[];
};

/**
 * Extrato de uma conta no período [inicio, fimExclusivo): saldo de abertura, cada movimento
 * com o saldo depois dele e o saldo de fechamento (até hoje, se o período ainda não acabou).
 * `movimentos` precisa trazer também os anteriores ao período (para o saldo de abertura).
 */
export function extratoDaConta<M extends Movimento>(
  conta: ContaParaSaldo,
  movimentos: readonly M[],
  periodo: { inicio: string; fimExclusivo: string },
  hoje: string,
): Extrato<M> {
  const saldoInicial = saldoEm(conta, movimentos, diaAnterior(periodo.inicio));
  const ultimoDia = diaAnterior(periodo.fimExclusivo);
  const ateDia = ultimoDia < hoje ? ultimoDia : hoje;

  const doPeriodo = movimentos
    .filter((m) => m.contaId === conta.id && m.dia >= periodo.inicio && m.dia < periodo.fimExclusivo)
    .sort((a, b) => (a.dia === b.dia ? 0 : a.dia < b.dia ? -1 : 1));

  let corrente: number = saldoInicial;
  let entradas = 0;
  let saidas = 0;
  let conferidos = 0;
  const linhas = doPeriodo.map((m) => {
    if (m.conferido) conferidos += 1;
    if (m.direcao === "in") entradas += m.valor;
    else saidas += m.valor;
    const soma = contaNoSaldo(conta, m, ateDia);
    if (soma) corrente += sinal(m);
    return { ...m, saldoDepois: soma ? cents(corrente) : null };
  });

  return {
    saldoInicial,
    saldoFinal: saldoEm(conta, movimentos, ateDia < periodo.inicio ? diaAnterior(periodo.inicio) : ateDia),
    entradas: cents(entradas),
    saidas: cents(saidas),
    conferidos,
    linhas,
  };
}

/** Movimentos do período que ainda não têm conta (para distribuir na conciliação). */
export function semConta<M extends Movimento>(
  movimentos: readonly M[],
  periodo: { inicio: string; fimExclusivo: string },
): M[] {
  return movimentos.filter((m) => m.contaId === null && m.dia >= periodo.inicio && m.dia < periodo.fimExclusivo);
}

/** Saldo com sinal de menos tipográfico quando negativo: "− R$ 200,00". */
export function formatarSaldo(valor: number): string {
  return valor < 0 ? `− ${formatBRL(cents(-valor))}` : formatBRL(cents(valor));
}
