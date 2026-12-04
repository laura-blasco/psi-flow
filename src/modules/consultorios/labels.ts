import type { Database } from "@/lib/supabase/database.types";

type Enums = Database["public"]["Enums"];

export const OFFICE_KIND_LABEL: Record<Enums["office_kind"], string> = {
  own: "Sala própria ou alugada",
  hourly: "Sublocada por hora",
  virtual: "Online",
};

export const COST_KIND_LABEL: Record<Enums["cost_kind"], string> = {
  fixed: "Fixo",
  variable: "Variável (estimativa)",
};

export const COST_RECURRENCE_LABEL: Record<Enums["cost_recurrence"], string> = {
  monthly: "Mensal",
  yearly: "Anual",
};
