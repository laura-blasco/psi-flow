import type { Database } from "@/lib/supabase/database.types";

export const CHANNEL_KIND_LABEL: Record<Database["public"]["Enums"]["channel_kind"], string> = {
  private: "Particular",
  platform: "Plataforma (intermediador)",
  insurance: "Plano de saúde",
};
