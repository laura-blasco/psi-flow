import { z } from "zod";

import { intField, moneyField, requiredText, uuid } from "@/lib/forms/form-state";
import { contaOpcional } from "@/modules/contas/schemas";
import { parsePercentToBps, type BasisPoints } from "@/lib/format/percent";

const percentField = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx): BasisPoints => {
    if (!v) return 0 as BasisPoints;
    const bps = parsePercentToBps(v);
    if (bps === null) {
      ctx.addIssue({ code: "custom", message: "Percentual entre 0 e 100. Exemplo: 2,9" });
      return z.NEVER;
    }
    return bps;
  });

export const channelSchema = z.object({
  id: uuid.optional(),
  name: requiredText("o nome do canal", 80),
  kind: z.enum(["private", "platform", "insurance"], { error: "Escolha o tipo." }),
  feePercent: percentField,
  feeFixed: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v : "0"))
    .pipe(moneyField()),
  payoutDays: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v : "0"))
    .pipe(intField(0, 365, "Prazo entre 0 e 365 dias.")),
  /** Conta onde o repasse costuma cair (opcional). */
  accountId: contaOpcional,
});

export type ChannelInput = z.infer<typeof channelSchema>;
