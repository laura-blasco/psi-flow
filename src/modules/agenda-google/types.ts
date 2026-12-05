/** Tipos comuns às agendas externas (Google hoje; Microsoft depois). */

export type CalendarProviderId = "google" | "microsoft";

export type BusyBlock = { start: Date; end: Date };

/** Corpo de evento no formato do Google Agenda (o adaptador da Microsoft converte). */
export type CalendarEventBody = {
  summary: string;
  description: string;
  location?: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  visibility: "private";
  transparency: "opaque";
  reminders: { useDefault: true };
  extendedProperties: { private: { sincro: "1" } };
};

/** O mínimo de um atendimento que a agenda externa precisa. */
export type AppointmentForCalendar = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: "scheduled" | "done" | "no_show" | "cancelled";
  modality: "in_person" | "online";
  /** Usado só para calcular iniciais em memória; nunca guardado nem registrado. */
  patientName: string | null;
  officeName: string | null;
};

export type TitleMode = "generic" | "initials";
