import { describe, expect, it } from "vitest";
import { dueAtFromDay } from "./day";
import { canHaveSubtasks, listedAlone, MAX_SUBTASKS, subtaskProgress, subtasksOf } from "./subtasks";
import { applyOperations, operationSchema, visibleTasks, type Operation, type TodayData } from "./sync";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const AT = "2026-12-04T15:00:00.000Z";
const EMPTY: TodayData = { tasks: [], habits: [] };
const create = (n: number, extra: object = {}) =>
  ({ id: id(100 + n), itemId: id(n), type: "create", kind: "task", title: `T${n}`, dueAt: null, createdAt: `2026-12-04T15:00:0${n}.000Z`, ...extra }) as Operation;
const op = (n: number, extra: object) => ({ id: id(500 + n), itemId: id(n), ...extra }) as Operation;

describe("subtarefas", () => {
  it("uma subtarefa nasce ligada à mãe e herda a área", () => {
    const data = applyOperations(EMPTY, [create(1, { area: "work" }), create(2, { parentId: id(1), area: "work" })]);
    expect(data.tasks.find((t) => t.id === id(2))?.parentId).toBe(id(1));
    expect(subtasksOf(data.tasks, id(1)).map((t) => t.title)).toEqual(["T2"]);
  });

  it("só tarefa, sem repetição, e não é filha dela mesma", () => {
    expect(operationSchema.safeParse(create(2, { parentId: id(1) })).success).toBe(true);
    expect(operationSchema.safeParse(create(2, { parentId: id(2) })).success).toBe(false);
    expect(operationSchema.safeParse(create(2, { parentId: id(1), kind: "habit" })).success).toBe(false);
    expect(operationSchema.safeParse(create(2, { parentId: id(1), repeat: "daily", dueAt: dueAtFromDay("2026-12-05") })).success).toBe(false);
  });

  it("excluir a mãe tira as filhas", () => {
    const data = applyOperations(EMPTY, [
      create(1), create(2, { parentId: id(1) }), create(3, { parentId: id(1) }), create(4),
      op(1, { type: "delete", deletedAt: AT }),
    ]);
    expect(data.tasks.map((t) => t.id)).toEqual([id(4)]);
  });

  it("sem data, a subtarefa vive dentro da mãe; com data, aparece também sozinha", () => {
    const data = applyOperations(EMPTY, [
      create(1), create(2, { parentId: id(1) }), create(3, { parentId: id(1), dueAt: dueAtFromDay("2026-12-05") }),
    ]);
    expect(visibleTasks(data.tasks, "2026-12-04").map((t) => t.id).sort()).toEqual([id(1), id(3)].sort());
    expect(data.tasks.map(listedAlone)).toEqual([true, false, true]);
  });

  it("conta o andamento e o limite", () => {
    const data = applyOperations(EMPTY, [
      create(1), create(2, { parentId: id(1) }), create(3, { parentId: id(1) }), op(2, { type: "setDone", doneAt: AT }),
    ]);
    const children = subtasksOf(data.tasks, id(1));
    expect(subtaskProgress(children)).toEqual({ done: 1, total: 2 });
    expect(canHaveSubtasks(data.tasks[0]!, children)).toBe(true);
    expect(canHaveSubtasks(data.tasks[1]!, [])).toBe(false);
    expect(canHaveSubtasks(data.tasks[0]!, Array.from({ length: MAX_SUBTASKS }, () => data.tasks[1]!))).toBe(false);
  });
});
