import { describe, expect, it } from "vitest";

import { appointmentFee, appointmentNet, expectedPaymentOn } from "./money";
import { firstStepsDone, toReceive } from "./painel";
import { appointmentSchema } from "./schemas";
import { weekSummary } from "./status";
import {
  addDays,
  addMinutesToTime,
  formatDayLabel,
  formatWeekLabel,
  instantToZoned,
  isLocalDate,
  startOfWeek,
  suggestStartTime,
  todayIn,
  weekDays,
  weekRange,
  zonedToInstant,
} from "./time";

const SP = "America/Sao_Paulo";

describe("datas no fuso do espaço", () => {
  it("converte dia e hora de São Paulo em instante UTC", () => {
    expect(zonedToInstant("2026-12-10", "22:30", SP).toISOString()).toBe("2026-12-11T01:30:00.000Z");
  });

  it("ida e volta preserva dia e hora", () => {
    expect(instantToZoned("2026-12-11T01:30:00Z", SP)).toEqual({ date: "2026-12-10", time: "22:30" });
  });

  it("respeita horário de verão de outros fusos", () => {
    expect(zonedToInstant("2026-07-01", "09:00", "Europe/Lisbon").toISOString()).toBe("2026-07-01T08:00:00.000Z");
    expect(zonedToInstant("2026-01-15", "09:00", "Europe/Lisbon").toISOString()).toBe("2026-01-15T09:00:00.000Z");
  });

  it("semana começa na segunda", () => {
    expect(startOfWeek("2026-12-06")).toBe("2026-11-30"); // domingo
    expect(startOfWeek("2026-11-30")).toBe("2026-11-30");
    expect(weekDays("2026-12-04")).toHaveLength(7);
    expect(weekDays("2026-12-04")[6]).toBe("2026-12-06");
  });

  it("intervalo da semana em instantes", () => {
    const { from, to } = weekRange("2026-12-04", SP);
    expect(from.toISOString()).toBe("2026-11-30T03:00:00.000Z");
    expect(to.toISOString()).toBe("2026-12-07T03:00:00.000Z");
  });

  it("soma dias atravessando mês e ano", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("valida datas de verdade", () => {
    expect(isLocalDate("2026-02-30")).toBe(false);
    expect(isLocalDate("2026-12-04")).toBe(true);
    expect(isLocalDate("04/12/2026")).toBe(false);
  });

  it("hoje é o dia local, não o do servidor", () => {
    expect(todayIn(SP, new Date("2026-12-05T02:00:00Z"))).toBe("2026-12-04");
  });

  it("rótulos em português", () => {
    expect(formatDayLabel("2026-12-04")).toBe("sex, 4 de dez");
    expect(formatWeekLabel("2026-12-04")).toBe("30 nov – 6 dez");
  });

  it("soma minutos a um horário sem passar da meia-noite", () => {
    expect(addMinutesToTime("09:00", 50)).toBe("09:50");
    expect(addMinutesToTime("23:30", 120)).toBe("23:59");
  });
});

describe("horário sugerido", () => {
  it("dia vazio começa às 8h", () => {
    expect(suggestStartTime([])).toBe("08:00");
  });
  it("logo depois da última consulta, em meia hora", () => {
    expect(suggestStartTime(["09:50", "11:20"])).toBe("11:30");
    expect(suggestStartTime(["10:00"])).toBe("10:00");
  });
  it("hoje não sugere horário que já passou", () => {
    expect(suggestStartTime([], { isToday: true, nowTime: "14:10" })).toBe("14:30");
  });
});

describe("taxa e líquido (espelho do banco)", () => {
  it("percentual + fixo", () => {
    expect(appointmentFee(20000, 1500, 150)).toBe(3150);
    expect(appointmentNet(20000, 1500, 150)).toBe(16850);
  });
  it("nunca passa do valor", () => {
    expect(appointmentFee(100, 0, 500)).toBe(100);
    expect(appointmentNet(100, 0, 500)).toBe(0);
  });
  it("arredonda ao centavo como o Postgres", () => {
    expect(appointmentFee(10050, 299, 0)).toBe(300); // 300,495 → 300
    expect(appointmentFee(150, 5000, 0)).toBe(75);
    expect(appointmentFee(1, 5000, 0)).toBe(1); // 0,5 → 1
  });
  it("recebimento previsto no fuso do espaço", () => {
    expect(expectedPaymentOn("2026-12-11T01:30:00Z", 30, SP)).toBe("2027-01-09");
    expect(expectedPaymentOn("2026-12-11T01:30:00Z", 0, SP)).toBe("2026-12-10");
  });
});

describe("formulário de consulta", () => {
  const base = { modality: "online", date: "2026-12-10", time: "14:00" };
  const pac = "0d9f2b8e-5a1c-4c3e-9b7a-1f2e3d4c5b6a";

  it("consulta vinculada só precisa de paciente, data e hora", () => {
    const r = appointmentSchema.parse({ ...base, patientId: pac, serviceId: "", price: "", durationMinutes: "" });
    expect(r).toMatchObject({ patientId: pac, serviceId: null, price: null, durationMinutes: undefined, title: null });
  });

  it("avulsa exige título", () => {
    const r = appointmentSchema.safeParse({ ...base, patientId: "" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["title"]);
    expect(appointmentSchema.safeParse({ ...base, title: "Avaliação" }).success).toBe(true);
  });

  it("converte valor e duração", () => {
    const r = appointmentSchema.parse({ ...base, title: "x", price: "180,50", durationMinutes: "50" });
    expect(r.price).toBe(18050);
    expect(r.durationMinutes).toBe(50);
  });

  it.each([
    { time: "25:00" },
    { date: "2026-02-30" },
    { modality: "telefone" },
    { durationMinutes: "1" },
    { patientId: "nao-e-uuid" },
  ])("recusa %o", (bad) => {
    expect(appointmentSchema.safeParse({ ...base, title: "x", ...bad }).success).toBe(false);
  });
});

describe("resumo da semana", () => {
  it("falta e cancelada só contam se pagas (igual ao Financeiro)", () => {
    expect(
      weekSummary([
        { status: "done", price_cents: 200, net_cents: 180, paid_at: "2026-12-04T10:00:00Z" },
        { status: "no_show", price_cents: 200, net_cents: 180, paid_at: null },
        { status: "cancelled", price_cents: 200, net_cents: 180, paid_at: null },
        { status: "no_show", price_cents: 100, net_cents: 90, paid_at: "2026-12-04T10:00:00Z" },
        { status: "scheduled", price_cents: 100, net_cents: 50, paid_at: null },
      ]),
    ).toEqual({ count: 3, net: 320, received: 270 });
  });
});

describe("painel", () => {
  it("separa atrasado de próximos 30 dias, sem contar faltas", () => {
    const r = toReceive(
      [
        { status: "done", net_cents: 100, paid_at: null, expected_payment_on: "2026-12-01" },
        { status: "no_show", net_cents: 50, paid_at: null, expected_payment_on: "2026-12-04" },
        { status: "scheduled", net_cents: 70, paid_at: null, expected_payment_on: "2026-12-04" },
        { status: "done", net_cents: 999, paid_at: "2026-12-02T10:00:00Z", expected_payment_on: "2026-12-01" },
        { status: "cancelled", net_cents: 999, paid_at: null, expected_payment_on: "2026-12-01" },
        { status: "scheduled", net_cents: 30, paid_at: null, expected_payment_on: "2027-01-02" },
        { status: "scheduled", net_cents: 999, paid_at: null, expected_payment_on: "2027-02-01" },
      ],
      "2026-12-04",
      "2027-01-03",
    );
    expect(r).toEqual({ overdue: 100, overdueCount: 1, upcoming: 100 });
  });
  it("não conta encontros de pacote (valor zero) como atrasados", () => {
    const r = toReceive(
      [
        { status: "done", net_cents: 100, paid_at: null, expected_payment_on: "2026-12-01" },
        { status: "done", net_cents: 0, paid_at: null, expected_payment_on: "2026-12-01", package_id: "p1" },
        { status: "scheduled", net_cents: 0, paid_at: null, expected_payment_on: "2026-12-20", package_id: "p1" },
      ],
      "2026-12-04",
      "2027-01-03",
    );
    expect(r).toEqual({ overdue: 100, overdueCount: 1, upcoming: 0 });
  });
  it("primeiros passos", () => {
    expect(firstStepsDone({ offices: 1, patients: 2, appointments: 0 })).toEqual({
      offices: false,
      patients: true,
      appointments: false,
    });
  });
});
