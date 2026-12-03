import { describe, expect, it } from "vitest";
import {
  applyOperations,
  operationSchema,
  visibleTasks,
  type Operation,
  type TodayData,
} from "./sync";

const OP = "11111111-1111-4111-8111-111111111111";
const TASK = "22222222-2222-4222-8222-222222222222";
const HABIT = "33333333-3333-4333-8333-333333333333";
const NOW = "2026-11-27T15:00:00.000Z";

const empty: TodayData = { tasks: [], habits: [] };
const createTask: Operation = {
  id: OP, itemId: TASK, type: "create", kind: "task", title: "Pagar luz", dueAt: null, createdAt: NOW,
};
const createHabit: Operation = { ...createTask, itemId: HABIT, kind: "habit", title: "Ler" };

describe("período do dia", () => {
  it("a tarefa e o hábito guardam o período escolhido e a edição o troca ou limpa", () => {
    const made = applyOperations(empty, [
      { ...createTask, period: "evening" },
      { ...createHabit, period: "morning" },
    ]);
    expect(made.tasks[0]!.period).toBe("evening");
    expect(made.habits[0]!.period).toBe("morning");
    const edited = applyOperations(made, [
      { id: OP, itemId: TASK, type: "edit", kind: "task", title: "Pagar luz", dueAt: null, period: "afternoon" },
      { id: OP, itemId: HABIT, type: "edit", kind: "habit", title: "Ler" },
    ]);
    expect(edited.tasks[0]!.period).toBe("afternoon");
    expect(edited.habits[0]!.period).toBeNull();
  });

  it("a validação aceita os três períodos e recusa o resto e o item de lista", () => {
    const ok = (period: string, kind = "task") =>
      operationSchema.safeParse({ ...createTask, kind, period, ...(kind === "list_item" ? { list: "market" } : {}) }).success;
    for (const p of ["morning", "afternoon", "evening"]) expect(ok(p)).toBe(true);
    expect(ok("night")).toBe(false);
    expect(ok("morning", "habit")).toBe(true);
    expect(ok("morning", "list_item")).toBe(false);
  });
});

describe("applyOperations", () => {
  it("aplicar a fila duas vezes dá o mesmo resultado", () => {
    const queue: Operation[] = [
      createTask,
      createHabit,
      { id: OP, itemId: TASK, type: "setDone", doneAt: NOW },
      { id: OP, itemId: HABIT, type: "setCheck", day: "2026-11-27", checked: true },
    ];
    const once = applyOperations(empty, queue);
    expect(applyOperations(once, queue)).toEqual(once);
    expect(once.tasks).toHaveLength(1);
    expect(once.tasks[0]!.doneAt).toBe(NOW);
    expect(once.habits[0]!.days).toEqual(["2026-11-27"]);
  });

  it("respeita a ordem: a última ação vence", () => {
    const result = applyOperations(empty, [
      createHabit,
      { id: OP, itemId: HABIT, type: "setCheck", day: "2026-11-27", checked: true },
      { id: OP, itemId: HABIT, type: "setCheck", day: "2026-11-27", checked: false },
    ]);
    expect(result.habits[0]!.days).toEqual([]);
  });

  it("exclui e ignora ações sobre item que não existe", () => {
    const result = applyOperations(empty, [
      createTask,
      { id: OP, itemId: TASK, type: "delete", deletedAt: NOW },
      { id: OP, itemId: TASK, type: "setDone", doneAt: NOW },
    ]);
    expect(result).toEqual({ ...empty, listItems: [] });
  });

  it("não altera os dados recebidos", () => {
    const data = applyOperations(empty, [createTask]);
    const copy = JSON.parse(JSON.stringify(data)) as TodayData;
    applyOperations(data, [{ id: OP, itemId: TASK, type: "setDone", doneAt: NOW }]);
    expect(data).toEqual(copy);
  });
});

describe("visibleTasks", () => {
  const task = (title: string, dueAt: string | null, doneAt: string | null = null) => ({
    id: title, title, dueAt, doneAt, createdAt: NOW,
  });

  it("esconde o que foi concluído antes de hoje e ordena pelo prazo", () => {
    const result = visibleTasks(
      [
        task("sem data", null),
        task("feita ontem", null, "2026-11-27T02:59:00Z"),
        task("feita hoje", "2026-11-28T12:00:00-03:00", "2026-11-27T03:00:00Z"),
        task("atrasada", "2026-11-01T12:00:00+00:00"),
      ],
      "2026-11-27",
    );
    expect(result.map((t) => t.title)).toEqual(["atrasada", "feita hoje", "sem data"]);
  });
});

describe("operationSchema", () => {
  it("aceita uma operação válida", () => {
    expect(operationSchema.safeParse(createTask).success).toBe(true);
  });

  it.each([
    ["tipo desconhecido", { ...createTask, type: "drop" }],
    ["título vazio", { ...createTask, title: "   " }],
    ["título longo", { ...createTask, title: "a".repeat(201) }],
    ["tipo de item não permitido", { ...createTask, kind: "kid_mission" }],
    ["identificador inválido", { ...createTask, itemId: "1" }],
    ["dia que não existe", { id: OP, itemId: HABIT, type: "setCheck", day: "2026-02-30", checked: true }],
  ])("recusa %s", (_, value) => {
    expect(operationSchema.safeParse(value).success).toBe(false);
  });
});

describe("lembrete do hábito", () => {
  it("guarda o horário na criação e a edição o troca ou limpa", () => {
    const made = applyOperations(empty, [{ ...createHabit, reminder: "07:30" }]);
    expect(made.habits[0]!.reminder).toBe("07:30");
    const changed = applyOperations(made, [
      { id: OP, itemId: HABIT, type: "edit", kind: "habit", title: "Ler", reminder: "21:00" },
    ]);
    expect(changed.habits[0]!.reminder).toBe("21:00");
    const cleared = applyOperations(changed, [{ id: OP, itemId: HABIT, type: "edit", kind: "habit", title: "Ler" }]);
    expect(cleared.habits[0]!.reminder).toBeNull();
  });

  it("a validação aceita HH:MM só em hábito", () => {
    const ok = (reminder: string, kind = "habit") =>
      operationSchema.safeParse({ ...createTask, kind, reminder }).success;
    expect(ok("07:30")).toBe(true);
    expect(ok("7:30")).toBe(false);
    expect(ok("25:00")).toBe(false);
    expect(ok("07:30", "task")).toBe(false);
  });
});

describe("pausa do hábito", () => {
  const pause = { from: "2026-12-01", to: "2026-12-10" };

  it("guarda a pausa na criação e a edição a troca ou limpa", () => {
    const made = applyOperations(empty, [{ ...createHabit, pause }]);
    expect(made.habits[0]!.pause).toEqual(pause);
    const cleared = applyOperations(made, [{ id: OP, itemId: HABIT, type: "edit", kind: "habit", title: "Ler" }]);
    expect(cleared.habits[0]!.pause).toBeNull();
  });

  it("a validação pede datas na ordem, até 120 dias e só em hábito", () => {
    const ok = (value: unknown, kind = "habit") =>
      operationSchema.safeParse({ ...createTask, kind, pause: value }).success;
    expect(ok(pause)).toBe(true);
    expect(ok({ from: "2026-12-10", to: "2026-12-01" })).toBe(false);
    expect(ok({ from: "2026-12-01", to: "2027-04-30" })).toBe(false);
    expect(ok({ from: "2026-12-01" })).toBe(false);
    expect(ok(pause, "task")).toBe(false);
  });
});

describe("etiquetas e etapas da tarefa", () => {
  const steps = [
    { id: "aaaa1111", title: "Lixar", done: false },
    { id: "bbbb2222", title: "Pintar", done: false },
  ];

  it("guardam na criação, a edição troca ou limpa, e marcar uma etapa mexe só nela", () => {
    const made = applyOperations(empty, [{ ...createTask, tags: ["casa"], steps }]);
    expect(made.tasks[0]).toMatchObject({ tags: ["casa"], steps });
    const marked = applyOperations(made, [{ id: OP, itemId: TASK, type: "setStep", stepId: "bbbb2222", done: true }]);
    expect(marked.tasks[0]!.steps!.map((s) => s.done)).toEqual([false, true]);
    // Reaplicar dá o mesmo resultado, e uma etapa que não existe não muda nada.
    const again = applyOperations(marked, [{ id: OP, itemId: TASK, type: "setStep", stepId: "bbbb2222", done: true }]);
    expect(again).toEqual(marked);
    expect(applyOperations(made, [{ id: OP, itemId: TASK, type: "setStep", stepId: "zzzz9999", done: true }])).toEqual(made);
    const cleared = applyOperations(marked, [{ id: OP, itemId: TASK, type: "edit", kind: "task", title: "Pintar a sala", dueAt: null }]);
    expect(cleared.tasks[0]).toMatchObject({ tags: null, steps: null });
  });

  it("a validação recusa o que não cabe", () => {
    const ok = (extra: object, kind = "task") => operationSchema.safeParse({ ...createTask, kind, ...extra }).success;
    expect(ok({ tags: ["casa", "saúde"], steps })).toBe(true);
    expect(ok({ tags: ["a", "b", "c", "d", "e", "f"] })).toBe(false);
    expect(ok({ tags: ["Casa"] })).toBe(true);
    expect(ok({ tags: ["!!"] })).toBe(false);
    expect(ok({ tags: ["casa", "casa"] })).toBe(false);
    expect(ok({ tags: ["x".repeat(21)] })).toBe(false);
    expect(ok({ steps: [steps[0], steps[0]] })).toBe(false);
    expect(ok({ steps: [{ id: "A!", title: "x", done: false }] })).toBe(false);
    expect(ok({ steps: Array.from({ length: 21 }, (_, i) => ({ id: `id${String(i).padStart(4, "0")}`, title: "x", done: false })) })).toBe(false);
    expect(ok({ steps, dueAt: NOW, repeat: "daily" })).toBe(false);
    expect(ok({ tags: ["casa"] }, "habit")).toBe(false);
    expect(operationSchema.safeParse({ id: OP, itemId: TASK, type: "setStep", stepId: "aaaa1111", done: true }).success).toBe(true);
    expect(operationSchema.safeParse({ id: OP, itemId: TASK, type: "setStep", stepId: "?", done: true }).success).toBe(false);
  });
});
