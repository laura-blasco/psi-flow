import { formatBRL } from "@/lib/format/money";
import type { Tables } from "@/lib/supabase/database.types";
import { Disclosure } from "@/ui/disclosure";
import { EmptyState } from "@/ui/empty-state";

import { CostForm } from "./cost-form";
import { monthlyCostCents } from "./costs";
import { COST_RECURRENCE_LABEL } from "./labels";

type Cost = Pick<Tables<"costs">, "id" | "description" | "amount_cents" | "kind" | "recurrence" | "due_day">;

export function CostList({ costs, officeId }: { costs: Cost[]; officeId?: string }) {
  if (costs.length === 0) {
    return <EmptyState>Nenhum custo cadastrado ainda.</EmptyState>;
  }
  return (
    <ul className="space-y-3">
      {costs.map((cost) => (
        <li key={cost.id}>
          <Disclosure
            summary={
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{cost.description}</span>
                  <span className="block text-xs text-ink-muted">
                    {COST_RECURRENCE_LABEL[cost.recurrence]}
                    {cost.kind === "variable" && " · variável"}
                    {cost.due_day && ` · vence dia ${cost.due_day}`}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold tabular-nums">{formatBRL(monthlyCostCents(cost))}</span>
                  <span className="block text-xs text-ink-muted">por mês</span>
                </span>
              </span>
            }
          >
            <CostForm cost={cost} officeId={officeId} />
          </Disclosure>
        </li>
      ))}
    </ul>
  );
}
