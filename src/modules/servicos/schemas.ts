import { z } from "zod";

import { intField, moneyField, requiredText, uuid } from "@/lib/forms/form-state";

export const serviceSchema = z.object({
  id: uuid.optional(),
  name: requiredText("o nome do serviço", 80),
  durationMinutes: intField(5, 600, "Duração entre 5 e 600 minutos."),
  price: moneyField(),
});

export type ServiceInput = z.infer<typeof serviceSchema>;
