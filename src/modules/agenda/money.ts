import { cents, type Cents } from "@/lib/format/money";

import { addDays, instantToZoned, type LocalDate } from "./time";

/**
 * Espelho, em TypeScript, do que o banco calcula em private.appointment_compute.
 * Serve para mostrar a prévia na tela antes de salvar. O valor gravado é sempre
 * o do banco; os testes garantem que as duas contas batem nos mesmos exemplos.
 */
export function appointmentFee(priceCents: number, feeBps: number, feeFixedCents: number): Cents {
  // Postgres round() em numeric arredonda metade para longe do zero.
  const percent = Math.round((priceCents * feeBps) / 10_000);
  return cents(Math.min(priceCents, percent + feeFixedCents));
}

export function appointmentNet(priceCents: number, feeBps: number, feeFixedCents: number): Cents {
  return cents(priceCents - appointmentFee(priceCents, feeBps, feeFixedCents));
}

export function expectedPaymentOn(startsAt: Date | string, payoutDays: number, timeZone: string): LocalDate {
  return addDays(instantToZoned(startsAt, timeZone).date, payoutDays);
}
