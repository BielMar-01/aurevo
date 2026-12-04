import { describe, expect, it } from "vitest";
import { goalDaysLeft, goalDeadlineText, goalProgress, type GoalItem } from "./life-goal";

const task = (done: boolean): GoalItem => ({ id: String(Math.random()), kind: "task", title: "t", done });
const habit: GoalItem = { id: "h", kind: "habit", title: "h", done: false };

describe("metas de vida", () => {
  it("mede só as tarefas quando não há valor", () => {
    const p = goalProgress([task(true), task(false), task(false), task(true), habit], { targetCents: null, savedCents: 0 });
    expect(p).toEqual({ tasksDone: 2, tasksTotal: 4, habits: 1, percent: 50 });
  });
  it("faz a média entre tarefas e dinheiro", () => {
    expect(goalProgress([task(true), task(true)], { targetCents: 1000, savedCents: 500 }).percent).toBe(75);
  });
  it("só dinheiro e dinheiro acima da meta", () => {
    expect(goalProgress([], { targetCents: 1000, savedCents: 250 }).percent).toBe(25);
    expect(goalProgress([], { targetCents: 1000, savedCents: 9999 }).percent).toBe(100);
  });
  it("sem nada que se meça, não inventa porcentagem", () => {
    expect(goalProgress([habit], { targetCents: null, savedCents: 0 }).percent).toBeNull();
    expect(goalProgress([], { targetCents: null, savedCents: 0 }).percent).toBeNull();
  });
  it("conta os dias até a data e escreve por extenso", () => {
    expect(goalDaysLeft("2026-12-10", "2026-12-03")).toBe(7);
    expect(goalDaysLeft(null, "2026-12-03")).toBeNull();
    expect(goalDeadlineText(7)).toBe("Faltam 7 dias");
    expect(goalDeadlineText(1)).toBe("Falta 1 dia");
    expect(goalDeadlineText(0)).toBe("É hoje");
    expect(goalDeadlineText(-3)).toBe("Passou há 3 dias");
    expect(goalDeadlineText(null)).toBe("Sem data");
  });
});
