import { cents, type Cents } from "@/lib/format/money";

export type CostRecurrence = "monthly" | "yearly";

export type RecurringCost = {
  amount_cents: number;
  recurrence: CostRecurrence;
};

/**
 * Quanto um custo pesa por mês. Custos anuais (ex.: anuidade do CRP) são
 * divididos por 12 e arredondados para o centavo mais próximo.
 * Usada pela calculadora de precificação e pelo painel: mesma regra nos dois.
 */
export function monthlyCostCents(cost: RecurringCost): Cents {
  switch (cost.recurrence) {
    case "monthly":
      return cents(cost.amount_cents);
    case "yearly":
      return cents(Math.round(cost.amount_cents / 12));
  }
}

/** Soma o peso mensal de vários custos. */
export function totalMonthlyCents(costs: readonly RecurringCost[]): Cents {
  return cents(costs.reduce((total, cost) => total + monthlyCostCents(cost), 0));
}
