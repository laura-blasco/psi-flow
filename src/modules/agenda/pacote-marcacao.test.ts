import { describe, expect, it } from "vitest";

import { packageFit, packageFitMessage, parseSessions, suggestedRepeatCount } from "./pacote-marcacao";
import { isWeekend } from "./time";

describe("pacote na marcação", () => {
  it("sugere repetir pelos encontros que sobram", () => {
    expect(suggestedRepeatCount(4)).toBe(4);
    expect(suggestedRepeatCount(1)).toBeNull();
    expect(suggestedRepeatCount(0)).toBeNull();
    expect(suggestedRepeatCount(80)).toBe(52);
  });

  it("aceita encontros de 1 a 100", () => {
    expect(parseSessions("8")).toBe(8);
    expect(parseSessions(" 1 ")).toBe(1);
    expect(parseSessions("0")).toBeNull();
    expect(parseSessions("101")).toBeNull();
    expect(parseSessions("2,5")).toBeNull();
    expect(parseSessions("")).toBeNull();
  });

  it("cabe quando sobra encontro para todas as datas", () => {
    expect(packageFit(4, 1, 3)).toEqual({ ok: true, left: 3 });
  });

  it("não deixa o total ficar abaixo do que já foi marcado", () => {
    const fit = packageFit(2, 3, 1);
    expect(fit).toEqual({ ok: false, reason: "below_used", used: 3 });
    if (!fit.ok) expect(packageFitMessage(fit, 2)).toContain("já tem 3 encontros marcados");
  });

  it("avisa quantos sobram quando a repetição passa do pacote", () => {
    const fit = packageFit(4, 2, 5);
    expect(fit).toEqual({ ok: false, reason: "too_many", left: 2, asked: 5 });
    if (!fit.ok) expect(packageFitMessage(fit, 4)).toContain("2 encontros sobrando");
    const cheio = packageFit(4, 4, 1);
    if (!cheio.ok) expect(packageFitMessage(cheio, 4)).toContain("já foram usados");
  });
});

describe("fim de semana", () => {
  it("sábado e domingo", () => {
    expect(isWeekend("2026-12-05")).toBe(true); // sábado
    expect(isWeekend("2026-12-06")).toBe(true); // domingo
    expect(isWeekend("2026-12-07")).toBe(false); // segunda
  });
});
