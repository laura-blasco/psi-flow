import { describe, expect, it } from "vitest";

import { activeCount, atendimentosLabel, dayLoad, groupByDay } from "./calendario";
import { addMonths, formatMonthLabel, monthGrid, monthGridRange, sameMonth, startOfMonth } from "./time";

const SP = "America/Sao_Paulo";

describe("grade do mês", () => {
  it("dezembro de 2026 começa na segunda 30/nov e termina no domingo 3/jan", () => {
    const weeks = monthGrid("2026-12-17");
    expect(weeks).toHaveLength(5);
    expect(weeks[0]![0]).toBe("2026-11-30");
    expect(weeks.at(-1)![6]).toBe("2027-01-03");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("mês que começa na segunda não ganha semana vazia antes", () => {
    // Fevereiro de 2027 começa numa segunda e tem 28 dias: 4 semanas exatas.
    const weeks = monthGrid("2027-02-10");
    expect(weeks).toHaveLength(4);
    expect(weeks[0]![0]).toBe("2027-02-01");
    expect(weeks.at(-1)![6]).toBe("2027-02-28");
  });

  it("mês que pede 6 semanas", () => {
    // Agosto de 2027: começa no domingo, 31 dias.
    const weeks = monthGrid("2027-08-01");
    expect(weeks).toHaveLength(6);
    expect(weeks[0]![6]).toBe("2027-08-01");
  });

  it("intervalo cobre a grade inteira no fuso", () => {
    const { from, to } = monthGridRange("2026-12-04", SP);
    expect(from.toISOString()).toBe("2026-11-30T03:00:00.000Z");
    expect(to.toISOString()).toBe("2027-01-04T03:00:00.000Z");
  });
});

describe("navegação por mês", () => {
  it("soma meses e ajusta o fim do mês", () => {
    expect(addMonths("2026-12-04", 1)).toBe("2027-01-04");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2027-01-15", -1)).toBe("2026-12-15");
    expect(addMonths("2026-03-31", -13)).toBe("2025-02-28");
  });

  it("rótulos e comparação", () => {
    expect(startOfMonth("2026-12-17")).toBe("2026-12-01");
    expect(formatMonthLabel("2026-03-09")).toBe("março de 2026");
    expect(sameMonth("2026-12-01", "2026-12-31")).toBe(true);
    expect(sameMonth("2026-11-30", "2026-12-01")).toBe(false);
  });
});

describe("contagem por dia", () => {
  const rows = [
    { starts_at: "2026-12-04T12:00:00Z", status: "scheduled" as const },
    { starts_at: "2026-12-04T23:30:00Z", status: "done" as const }, // 20:30 em SP, ainda dia 4
    { starts_at: "2026-12-05T02:30:00Z", status: "cancelled" as const }, // 23:30 do dia 4 em SP
    { starts_at: "2026-12-05T03:00:00Z", status: "no_show" as const }, // 00:00 do dia 5 em SP
  ];

  it("agrupa pelo dia local, não pelo UTC", () => {
    const byDay = groupByDay(rows, SP);
    expect(byDay.get("2026-12-04")).toHaveLength(3);
    expect(byDay.get("2026-12-05")).toHaveLength(1);
  });

  it("cancelada não ocupa a agenda; falta ocupa", () => {
    const byDay = groupByDay(rows, SP);
    expect(activeCount(byDay.get("2026-12-04"))).toBe(2);
    expect(activeCount(byDay.get("2026-12-05"))).toBe(1);
    expect(activeCount(undefined)).toBe(0);
    // Sublocação ocupa a sala, não a agenda da psicóloga.
    expect(
      activeCount([
        { status: "scheduled", kind: "room_rental" },
        { status: "done", kind: "session" },
      ]),
    ).toBe(1);
  });

  it("intensidade relativa ao dia mais cheio", () => {
    expect(dayLoad(0, 6)).toBe(0);
    expect(dayLoad(1, 6)).toBe(1);
    expect(dayLoad(3, 6)).toBe(2);
    expect(dayLoad(6, 6)).toBe(3);
    expect(dayLoad(1, 1)).toBe(3);
    expect(dayLoad(2, 0)).toBe(0);
  });

  it("singular e plural", () => {
    expect(atendimentosLabel(1)).toBe("1 atendimento");
    expect(atendimentosLabel(0)).toBe("0 atendimentos");
  });
});
