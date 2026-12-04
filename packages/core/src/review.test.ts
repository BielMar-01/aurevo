import { describe, expect, it } from "vitest";
import { focusLeft, lastSunday, reviewOverdue, pauseFocus, resumeFocus, reviewDue, startFocus } from "./review";
import type { Task } from "./sync";

// 2026-12-06 é domingo; 07 é segunda; 04 é sexta.
describe("quando lembrar da revisão", () => {
  it("só no domingo e na segunda", () => {
    expect(reviewDue("2026-12-06", null)).toBe(true);
    expect(reviewDue("2026-12-07", null)).toBe(true);
    expect(reviewDue("2026-12-08", null)).toBe(false);
    expect(reviewDue("2026-12-04", null)).toBe(false);
  });
  it("não repete depois de feita", () => {
    expect(reviewDue("2026-12-07", "2026-12-06")).toBe(false);
    expect(reviewDue("2026-12-06", "2026-12-06")).toBe(false);
  });
  it("uma revisão da semana passada não vale", () => {
    expect(reviewDue("2026-12-06", "2026-12-04")).toBe(true);
    expect(reviewDue("2026-12-13", "2026-12-06")).toBe(true);
    expect(reviewDue("2026-12-14", "2026-12-13")).toBe(false);
    expect(reviewDue("2026-12-14", "2026-12-08")).toBe(true);
  });
  it("acha o domingo", () => {
    expect(lastSunday("2026-12-09")).toBe("2026-12-06");
    expect(lastSunday("2026-12-06")).toBe("2026-12-06");
  });
});

const task = (id: string, dueAt: string | null, extra: Partial<Task> = {}) =>
  ({ id, title: id, dueAt, doneAt: null, createdAt: "2026-11-01T12:00:00Z", ...extra }) as Task;

describe("tarefas que ficaram para trás", () => {
  const list = [
    task("velha", "2026-12-01T15:00:00Z"),
    task("ontem", "2026-12-06T15:00:00Z"),
    task("hoje", "2026-12-07T15:00:00Z"),
    task("feita", "2026-12-01T15:00:00Z", { doneAt: "2026-12-02T15:00:00Z" }),
    task("sem-data", null),
    task("de-outro", "2026-12-02T15:00:00Z", { assignee: "outra" }),
  ];
  it("traz só as abertas e vencidas, da mais antiga", () => {
    expect(reviewOverdue(list, "2026-12-07", "eu").map((t) => t.id)).toEqual(["velha", "ontem"]);
  });
});

describe("modo foco", () => {
  it("conta o tempo, pausa e retoma", () => {
    const run = startFocus(25, "t1", 1_000);
    expect(focusLeft(run, 1_000)).toBe(25 * 60_000);
    expect(focusLeft(run, 1_000 + 60_000)).toBe(24 * 60_000);
    const paused = pauseFocus(run, 1_000 + 60_000);
    expect(focusLeft(paused, 9_999_999)).toBe(24 * 60_000);
    const back = resumeFocus(paused, 5_000_000);
    expect(focusLeft(back, 5_000_000 + 1000)).toBe(24 * 60_000 - 1000);
  });
  it("não passa de zero nem do limite", () => {
    expect(focusLeft(startFocus(1, null, 0), 10 * 60_000)).toBe(0);
    expect(startFocus(999, null, 0).minutes).toBe(120);
    expect(startFocus(0, null, 0).minutes).toBe(1);
  });
});
