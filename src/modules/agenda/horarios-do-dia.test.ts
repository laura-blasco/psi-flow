import { describe, expect, it } from "vitest";

import {
  buildDayTimeline,
  clampToDay,
  formatDuration,
  minutesToTime,
  selectionFor,
  timeToMinutes,
  type DayItem,
  type TimelineEntry,
} from "./horarios-do-dia";

const m = timeToMinutes;
const SALA_A = "a";
const SALA_B = "b";

function item(id: string, start: string, end: string, extra: Partial<DayItem> = {}): DayItem {
  return { id, start: m(start), end: m(end), kind: "session", officeId: SALA_A, label: id, office: "Sala A", ...extra };
}

const session = { kind: "session" as const, office_id: SALA_A };
const rentalA = { kind: "room_rental" as const, office_id: SALA_A };

const freeTimes = (entries: TimelineEntry[]) =>
  entries.flatMap((e) => (e.type === "free" ? [minutesToTime(e.at)] : []));

describe("minutos do dia", () => {
  it("converte hora e minutos", () => {
    expect(timeToMinutes("09:30")).toBe(570);
    expect(minutesToTime(570)).toBe("09:30");
    expect(minutesToTime(1440)).toBe("24:00");
  });

  it("corta o que atravessa a meia-noite", () => {
    expect(
      clampToDay("2026-12-09", { date: "2026-12-08", time: "23:30" }, { date: "2026-12-09", time: "00:20" }),
    ).toEqual({ start: 0, end: 20 });
    expect(
      clampToDay("2026-12-09", { date: "2026-12-09", time: "23:30" }, { date: "2026-12-10", time: "00:20" }),
    ).toEqual({ start: 1410, end: 1440 });
  });

  it("formata a duração", () => {
    expect(formatDuration(50)).toBe("50 min");
    expect(formatDuration(60)).toBe("1h");
    expect(formatDuration(90)).toBe("1h30");
  });
});

describe("horário escolhido", () => {
  const items = [item("ana", "14:00", "14:50")];

  it("encostar não bate", () => {
    expect(selectionFor(items, "14:50", 50, session)?.clashes).toEqual([]);
    expect(selectionFor(items, "13:10", 50, session)?.clashes).toEqual([]);
  });

  it("sobrepor bate, considerando a duração", () => {
    expect(selectionFor(items, "13:30", 50, session)?.clashes.map((c) => c.id)).toEqual(["ana"]);
    expect(selectionFor(items, "13:30", 30, session)?.clashes).toEqual([]);
  });

  it("ignora o próprio atendimento ao editar", () => {
    expect(selectionFor(items, "14:00", 50, session, "ana")?.clashes).toEqual([]);
  });

  it("hora incompleta não escolhe nada", () => {
    expect(selectionFor(items, "14:", 50, session)).toBeNull();
  });
});

describe("linha do tempo do dia", () => {
  it("dia vazio: horários livres de meia em meia hora, das 7h às 21h", () => {
    const { entries } = buildDayTimeline([], { durationMinutes: 50, space: session, selectedTime: "" });
    const times = freeTimes(entries);
    expect(times[0]).toBe("07:00");
    expect(times.at(-1)).toBe("20:30");
    expect(times).toHaveLength(28);
  });

  it("tira os horários ocupados e avisa onde a duração não cabe", () => {
    const { entries } = buildDayTimeline([item("ana", "09:00", "09:50"), item("bia", "10:30", "11:20")], {
      durationMinutes: 50,
      space: session,
      selectedTime: "",
    });
    const times = freeTimes(entries);
    expect(times).not.toContain("09:00");
    expect(times).not.toContain("09:30");
    expect(times).not.toContain("10:30");
    const ten = entries.find((e) => e.type === "free" && e.at === m("10:00"));
    expect(ten).toMatchObject({ fits: false, freeMinutes: 30 });
    const eight = entries.find((e) => e.type === "free" && e.at === m("08:00"));
    expect(eight).toMatchObject({ fits: true, freeMinutes: 60 });
    // Marcados aparecem na ordem, no meio dos livres.
    const order = entries.map((e) => (e.type === "busy" ? e.item.id : minutesToTime(e.at)));
    expect(order.indexOf("ana")).toBeLessThan(order.indexOf("10:00"));
    expect(order.indexOf("10:00")).toBeLessThan(order.indexOf("bia"));
  });

  it("marca o livre escolhido; horário fora da grade ou que bate vira destaque próprio", () => {
    const items = [item("ana", "14:00", "14:50")];
    const free = buildDayTimeline(items, { durationMinutes: 50, space: session, selectedTime: "15:00" });
    expect(free.entries.find((e) => e.type === "free" && e.at === m("15:00"))).toMatchObject({ selected: true });
    expect(free.entries.some((e) => e.type === "selection")).toBe(false);

    const offGrid = buildDayTimeline(items, { durationMinutes: 50, space: session, selectedTime: "15:10" });
    expect(offGrid.entries.find((e) => e.type === "selection")).toMatchObject({ at: m("15:10"), clashes: [] });

    const clash = buildDayTimeline(items, { durationMinutes: 50, space: session, selectedTime: "13:30" });
    const sel = clash.entries.find((e) => e.type === "selection");
    expect(sel && sel.type === "selection" && sel.clashes.map((c) => c.id)).toEqual(["ana"]);
    expect(clash.entries.find((e) => e.type === "free" && e.at === m("13:30"))).toMatchObject({ selected: false });
  });

  it("consulta não disputa com sublocação de outra sala", () => {
    const items = [item("paula", "10:00", "12:00", { kind: "room_rental", officeId: SALA_B, office: "Sala B" })];
    const { entries } = buildDayTimeline(items, { durationMinutes: 50, space: session, selectedTime: "" });
    expect(freeTimes(entries)).toContain("10:30");
    expect(entries.find((e) => e.type === "busy")).toMatchObject({ competes: false });
  });

  it("sublocação só disputa a mesma sala", () => {
    const items = [
      item("ana", "10:00", "10:50"),
      item("bia", "11:00", "11:50", { officeId: SALA_B, office: "Sala B" }),
    ];
    const { entries } = buildDayTimeline(items, { durationMinutes: 60, space: rentalA, selectedTime: "" });
    const times = freeTimes(entries);
    expect(times).not.toContain("10:00");
    expect(times).toContain("11:00");
    const busy = entries.flatMap((e) => (e.type === "busy" ? [[e.item.id, e.competes]] : []));
    expect(busy).toEqual([
      ["ana", true],
      ["bia", false],
    ]);
  });

  it("hoje: não oferece o que já passou", () => {
    const { entries } = buildDayTimeline([], {
      durationMinutes: 50,
      space: session,
      selectedTime: "",
      nowMinutes: m("15:10"),
    });
    expect(freeTimes(entries)[0]).toBe("15:30");
  });

  it("alarga o dia para mostrar atendimentos cedo ou tarde", () => {
    const { entries } = buildDayTimeline([item("cedo", "06:15", "07:05")], {
      durationMinutes: 50,
      space: session,
      selectedTime: "21:30",
    });
    const times = freeTimes(entries);
    expect(times[0]).toBe("06:00");
    expect(times).toContain("21:30");
    expect(entries[1]).toMatchObject({ type: "busy" });
  });

  it("ao editar, o próprio atendimento sai da lista e o horário dele fica escolhido", () => {
    const items = [item("este", "09:00", "09:50"), item("ana", "10:00", "10:50")];
    const { entries, selection } = buildDayTimeline(items, {
      durationMinutes: 50,
      space: session,
      selectedTime: "09:00",
      ignoreId: "este",
    });
    expect(entries.some((e) => e.type === "busy" && e.item.id === "este")).toBe(false);
    expect(selection?.clashes).toEqual([]);
    expect(entries.find((e) => e.type === "free" && e.at === m("09:00"))).toMatchObject({ selected: true, fits: true });
  });
});
