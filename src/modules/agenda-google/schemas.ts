import { z } from "zod";

import { checkbox } from "@/lib/forms/form-state";

export const calendarPreferencesSchema = z.object({
  titleMode: z.enum(["generic", "initials"], { error: "Escolha como o título aparece." }),
  pushEnabled: checkbox,
  busyEnabled: checkbox,
});

export const disconnectSchema = z.object({ deleteCalendar: checkbox });
