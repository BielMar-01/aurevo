import { describe, expect, it } from "vitest";
import { parseSlots, planForDay, programAdherence, programState, sessionsBetween, weekLoadPct, programWeekday, type Program } from "./program";

// 2026-12-07 é uma segunda-feira.
const program: Program = {
  id: "p",
  name: "Força",
  weeks: 4,
  startDay: "2026-12-07",
  slots: { 1: "A", 3: "B", 5: "A" },
  progressPct: 5,
};

describe("programas de treino", () => {
  it("sabe o dia da semana", () => {
    expect(programWeekday("2026-12-07")).toBe(1);
    expect(programWeekday("2026-12-13")).toBe(0);
  });
  it("diz se não começou, em que semana está e se acabou", () => {
    expect(programState(program, "2026-12-03")).toEqual({ state: "before", daysToStart: 4 });
    expect(programState(program, "2026-12-07")).toEqual({ state: "running", week: 1, weeks: 4 });
    expect(programState(program, "2026-12-14")).toEqual({ state: "running", week: 2, weeks: 4 });
    expect(programState(program, "2027-01-03")).toEqual({ state: "running", week: 4, weeks: 4 });
    expect(programState(program, "2027-01-04")).toEqual({ state: "done", weeks: 4 });
  });
  it("sobe a carga sugerida a cada semana", () => {
    expect([1, 2, 3, 4].map((w) => weekLoadPct(program, w))).toEqual([0, 5, 10, 15]);
  });
  it("dá a ficha do dia e descansa nos outros", () => {
    expect(planForDay(program, "2026-12-07")).toBe("A");
    expect(planForDay(program, "2026-12-08")).toBeNull();
    expect(planForDay(program, "2026-12-09")).toBe("B");
    expect(planForDay(program, "2026-12-04")).toBeNull();
    expect(planForDay(program, "2027-01-05")).toBeNull();
  });
  it("lista as sessões previstas, só dentro do programa", () => {
    const all = sessionsBetween(program, "2026-12-01", "2027-02-01");
    expect(all).toHaveLength(12);
    expect(all[0]).toEqual({ day: "2026-12-07", planId: "A", week: 1 });
    expect(all.at(-1)).toEqual({ day: "2027-01-01", planId: "A", week: 4 });
  });
  it("conta as sessões feitas na ficha certa e no dia certo", () => {
    const logs = [
      { day: "2026-12-07", planId: "A" },
      { day: "2026-12-09", planId: "A" },
      { day: "2026-12-11", planId: "A" },
    ];
    expect(programAdherence(program, logs, "2026-12-12")).toEqual({ planned: 3, done: 2 });
    expect(programAdherence(program, [], "2026-12-03")).toEqual({ planned: 0, done: 0 });
  });
  it("lê os dias escolhidos e ignora os vazios", () => {
    expect(parseSlots({ 0: "", 1: "A", 2: null, 5: " B " })).toEqual({ 1: "A", 5: "B" });
  });
});
