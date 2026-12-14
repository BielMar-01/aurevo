import { describe, expect, it } from "vitest";
import { applyOperations, operationSchema, type Operation, type TodayData } from "./sync";
import { COUPLE_PARTS, COUPLE_TASKS, coupleDayDone, coupleDayOf, coupleHistory, marksOn, PHRASES, QUESTIONS } from "./couple-day";

const SPACE = "00000000-0000-4000-8000-0000000000aa";
const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

describe("dia do casal", () => {
  it("os dois veem o mesmo conteúdo no mesmo dia", () => {
    expect(coupleDayOf(SPACE, "2026-12-07")).toEqual(coupleDayOf(SPACE, "2026-12-07"));
  });

  it("cada dia é diferente: nada repete ao longo de uma volta inteira da lista", () => {
    const days = Array.from({ length: PHRASES.length }, (_, n) => coupleDayOf(SPACE, addDays("2026-12-01", n)));
    for (const part of COUPLE_PARTS) {
      expect(new Set(days.map((day) => day[part])).size, part).toBe(PHRASES.length);
    }
  });

  it("dias seguidos sempre mudam as três partes", () => {
    for (let n = 0; n < 200; n++) {
      const a = coupleDayOf(SPACE, addDays("2026-12-01", n));
      const b = coupleDayOf(SPACE, addDays("2026-12-01", n + 1));
      for (const part of COUPLE_PARTS) expect(a[part]).not.toBe(b[part]);
    }
  });

  it("as listas têm o mesmo tamanho (a volta não repete uma parte antes da outra) e sem textos repetidos", () => {
    expect(QUESTIONS.length).toBe(PHRASES.length);
    expect(COUPLE_TASKS.length).toBe(PHRASES.length);
    for (const pool of [PHRASES, QUESTIONS, COUPLE_TASKS]) expect(new Set(pool).size).toBe(pool.length);
  });

  it("casais diferentes começam de pontos diferentes", () => {
    const other = "00000000-0000-4000-8000-0000000000bb";
    const same = ["2026-12-07", "2026-12-08", "2026-12-09"].every(
      (day) => coupleDayOf(SPACE, day).phrase === coupleDayOf(other, day).phrase,
    );
    expect(same).toBe(false);
  });

  it("lista as partes marcadas no dia", () => {
    const marks = [
      { day: "2026-12-07", part: "task" as const },
      { day: "2026-12-07", part: "phrase" as const },
      { day: "2026-12-06", part: "question" as const },
    ];
    expect(marksOn(marks, "2026-12-07")).toEqual(["phrase", "task"]);
    expect(marksOn(marks, "2026-12-08")).toEqual([]);
  });
});

describe("dia do casal na fila sem internet", () => {
  const op = (n: number, rest: Record<string, unknown>) =>
    ({ id: `00000000-0000-4000-8000-0000000010${n}0`, itemId: SPACE, ...rest }) as Operation;
  const data: TodayData = {
    tasks: [],
    habits: [],
    couple: { partnerName: "Bia" },
    coupleDay: { spaceId: SPACE, mine: [], partner: [{ day: "2026-12-07", part: "task" }] },
  };

  it("cada pessoa marca e desmarca o que é seu, sem mexer no da outra", () => {
    const marked = applyOperations(data, [
      op(1, { type: "setCoupleDay", day: "2026-12-07", part: "phrase", done: true }),
      op(2, { type: "setCoupleDay", day: "2026-12-07", part: "phrase", done: true }),
    ]);
    expect(marked.coupleDay!.mine).toEqual([{ day: "2026-12-07", part: "phrase" }]);
    expect(marked.coupleDay!.partner).toEqual(data.coupleDay!.partner);
    const cleared = applyOperations(marked, [op(3, { type: "setCoupleDay", day: "2026-12-07", part: "phrase", done: false })]);
    expect(cleared.coupleDay!.mine).toEqual([]);
  });

  it("sem espaço de Casal, a operação não cria nada", () => {
    const solo: TodayData = { tasks: [], habits: [], couple: null };
    expect(applyOperations(solo, [op(1, { type: "setCoupleDay", day: "2026-12-07", part: "task", done: true })])).not.toHaveProperty("coupleDay");
  });

  it("recusa parte desconhecida", () => {
    expect(operationSchema.safeParse(op(1, { type: "setCoupleDay", day: "2026-12-07", part: "beijo", done: true })).success).toBe(false);
    expect(operationSchema.safeParse(op(1, { type: "setCoupleDay", day: "2026-12-07", part: "question", done: true })).success).toBe(true);
  });
});

describe("dia do casal: preenchido e histórico", () => {
  const all = COUPLE_PARTS.map((part) => ({ day: "2026-12-07", part }));

  it("só some quando a pessoa marcou as três partes do dia", () => {
    expect(coupleDayDone(all, "2026-12-07")).toBe(true);
    expect(coupleDayDone(all.slice(0, 2), "2026-12-07")).toBe(false);
    expect(coupleDayDone(all, "2026-12-08")).toBe(false);
  });

  it("o histórico guarda os dias, o texto de cada um e quem marcou", () => {
    const rows = [
      { userId: "a", day: "2026-12-06", part: "phrase" as const },
      { userId: "a", day: "2026-12-07", part: "task" as const },
      { userId: "b", day: "2026-12-07", part: "phrase" as const },
    ];
    const history = coupleHistory(SPACE, rows);
    expect(history.map((entry) => entry.day)).toEqual(["2026-12-07", "2026-12-06"]);
    expect(history[0]!.content).toEqual(coupleDayOf(SPACE, "2026-12-07"));
    expect(history[0]!.marks).toEqual([
      { userId: "a", parts: ["task"] },
      { userId: "b", parts: ["phrase"] },
    ]);
  });
});
