import { describe, expect, it } from "vitest";

import {
  MAX_OCCURRENCES,
  competes,
  daysBetween,
  describeRecurrence,
  findClashes,
  recurrenceDates,
  shiftDate,
  summarizeDates,
} from "./recorrencia";
import { appointmentSchema } from "./schemas";
import { zonedToInstant } from "./time";

const SP = "America/Sao_Paulo";

describe("datas da série", () => {
  it("semanal com quantidade", () => {
    expect(recurrenceDates("2026-12-08", { intervalWeeks: 1, end: { kind: "count", count: 4 } })).toEqual([
      "2026-12-08",
      "2026-12-15",
      "2026-12-22",
      "2026-12-29",
    ]);
  });

  it("quinzenal até uma data, incluindo a data final e virando o ano", () => {
    expect(recurrenceDates("2026-12-08", { intervalWeeks: 2, end: { kind: "until", until: "2027-01-19" } })).toEqual([
      "2026-12-08",
      "2026-12-22",
      "2027-01-05",
      "2027-01-19",
    ]);
  });

  it("nunca passa do máximo", () => {
    expect(
      recurrenceDates("2026-01-06", { intervalWeeks: 1, end: { kind: "until", until: "2030-01-01" } }),
    ).toHaveLength(MAX_OCCURRENCES);
    expect(recurrenceDates("2026-01-06", { intervalWeeks: 1, end: { kind: "count", count: 500 } })).toHaveLength(
      MAX_OCCURRENCES,
    );
  });

  it("descreve a regra em português", () => {
    expect(describeRecurrence("2026-12-08", "14:00", 1)).toBe("Toda terça às 14:00");
    expect(describeRecurrence("2026-12-12", "09:00", 1)).toBe("Todo sábado às 09:00");
    expect(describeRecurrence("2026-12-08", "14:00", 2)).toBe("A cada 2 semanas, terça às 14:00");
    expect(summarizeDates(["2026-12-08", "2026-12-15"])).toBe("2 atendimentos, até ter, 15 de dez");
  });

  it("mantém a hora local mesmo atravessando mudança de fuso", () => {
    // Nova York muda de horário em 8/3/2026: 14h continua 14h local.
    const ny = "America/New_York";
    const dates = recurrenceDates("2026-03-03", { intervalWeeks: 1, end: { kind: "count", count: 2 } });
    expect(dates.map((d) => zonedToInstant(d, "14:00", ny).toISOString())).toEqual([
      "2026-03-03T19:00:00.000Z",
      "2026-03-10T18:00:00.000Z",
    ]);
  });
});

describe("esta e as próximas", () => {
  it("anda o mesmo número de dias que a consulta editada", () => {
    expect(daysBetween("2026-12-08", "2026-12-10")).toBe(2);
    expect(shiftDate("2026-12-29", "2026-12-08", "2026-12-10")).toBe("2026-12-31");
    expect(shiftDate("2026-12-29", "2026-12-08", "2026-12-07")).toBe("2026-12-28");
  });
});

describe("horários que batem", () => {
  const slot = (date: string, time: string, min = 50) => {
    const start = zonedToInstant(date, time, SP);
    return { start, end: new Date(start.getTime() + min * 60_000) };
  };
  const busy = [
    { id: "a", starts_at: "2026-12-15T17:00:00Z", ends_at: "2026-12-15T17:50:00Z" }, // 14:00–14:50 SP
    { id: "b", starts_at: "2026-12-22T17:50:00Z", ends_at: "2026-12-22T18:40:00Z" }, // 14:50–15:40 SP
  ];

  it("aponta só as datas sobrepostas; encostar não conta", () => {
    const slots = ["2026-12-08", "2026-12-15", "2026-12-22"].map((d) => slot(d, "14:00"));
    expect(findClashes(slots, busy)).toEqual([1]);
    expect(findClashes([slot("2026-12-22", "14:30")], busy)).toEqual([0]);
  });

  it("ignora as próprias consultas ao remarcar", () => {
    expect(findClashes([slot("2026-12-15", "14:10")], busy, new Set(["a"]))).toEqual([]);
  });
});

describe("formulário com repetição", () => {
  const base = { patientId: "", title: "Grupo", modality: "online", date: "2026-12-08", time: "14:00" };

  it("sem repetir, campos de série são opcionais", () => {
    const r = appointmentSchema.safeParse(base);
    expect(r.success && r.data.repeat).toBe("");
  });

  it("pede a quantidade ou a data final", () => {
    expect(appointmentSchema.safeParse({ ...base, repeat: "1", endKind: "count", count: "" }).success).toBe(false);
    expect(appointmentSchema.safeParse({ ...base, repeat: "1", endKind: "count", count: "1" }).success).toBe(false);
    expect(appointmentSchema.safeParse({ ...base, repeat: "1", endKind: "count", count: "12" }).success).toBe(true);
    expect(appointmentSchema.safeParse({ ...base, repeat: "2", endKind: "until", until: "" }).success).toBe(false);
    expect(appointmentSchema.safeParse({ ...base, repeat: "2", endKind: "until", until: "2026-12-01" }).success).toBe(
      false,
    );
    expect(appointmentSchema.safeParse({ ...base, repeat: "2", endKind: "until", until: "2027-03-01" }).success).toBe(
      true,
    );
  });

  it("recusa intervalo desconhecido e escopo inválido", () => {
    expect(appointmentSchema.safeParse({ ...base, repeat: "3" }).success).toBe(false);
    expect(appointmentSchema.safeParse({ ...base, scope: "todas" }).success).toBe(false);
  });
});

describe("o que bate com o quê", () => {
  const consulta = (office_id: string | null) => ({ kind: "session" as const, office_id });
  const sublocacao = (office_id: string | null) => ({ kind: "room_rental" as const, office_id });
  it("duas consultas sempre disputam a psicóloga", () => {
    expect(competes(consulta("sala1"), consulta("online"))).toBe(true);
  });
  it("sublocação disputa só a mesma sala", () => {
    expect(competes(sublocacao("sala1"), consulta("sala1"))).toBe(true);
    expect(competes(consulta("sala1"), sublocacao("sala1"))).toBe(true);
    expect(competes(sublocacao("sala1"), consulta("online"))).toBe(false);
    expect(competes(sublocacao("sala1"), sublocacao("sala2"))).toBe(false);
    expect(competes(sublocacao(null), sublocacao(null))).toBe(false);
  });
});
