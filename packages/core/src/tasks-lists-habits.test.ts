import { describe, expect, it } from "vitest";
import { checksInWeek, habitStreak, isHabitDay } from "./habit";
import { describeRepeat, firstTaskDay, nextTaskDay, type RepeatRule } from "./recurrence";
import { applyOperations, operationSchema, type Operation, type TodayData } from "./sync";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const AT = "2026-11-10T15:00:00.000Z";
const DUE = "2026-11-10T12:00:00-03:00"; // terça
const ANA = id(901);
const BIA = id(902);
const CAIO = id(903);
const EMPTY: TodayData = { tasks: [], habits: [] };

const create = (n: number, extra: object = {}) =>
  ({
    id: id(100 + n), itemId: id(n), type: "create", kind: "task", title: `T${n}`,
    dueAt: DUE, createdAt: AT, ...extra,
  }) as Operation;
const done = (n: number, next: number, doneAt: string | null = AT) =>
  ({ id: id(200 + n), itemId: id(n), type: "setDone", doneAt, nextId: id(next) }) as Operation;
const edit = (n: number, extra: object) =>
  ({ id: id(300 + n), itemId: id(n), type: "edit", kind: "task", title: "Novo nome", ...extra }) as Operation;

describe("próxima data com regra completa", () => {
  const next = (due: string, rule: RepeatRule, doneDay = due) =>
    nextTaskDay(due, rule, Number(due.slice(8)), doneDay);

  it("a cada N dias, semanas e meses, sem perder o alinhamento no atraso", () => {
    expect(next("2026-11-10", { repeat: "daily", every: 3 })).toBe("2026-11-13");
    expect(next("2026-11-10", { repeat: "daily", every: 3 }, "2026-11-20")).toBe("2026-11-22");
    expect(next("2026-11-10", { repeat: "weekly", every: 2 })).toBe("2026-11-24");
    expect(next("2026-11-30", { repeat: "monthly", every: 3 })).toBe("2027-02-28");
  });

  it("dias da semana escolhidos, inclusive a cada duas semanas", () => {
    const rule: RepeatRule = { repeat: "weekly", weekdays: [1, 4] }; // seg e qui
    expect(next("2026-11-09", rule)).toBe("2026-11-12");
    expect(next("2026-11-12", rule)).toBe("2026-11-16");
    expect(next("2026-11-09", rule, "2026-11-20")).toBe("2026-11-23");
    const other = { ...rule, every: 2 };
    expect(next("2026-11-09", other)).toBe("2026-11-12");
    expect(next("2026-11-12", other)).toBe("2026-11-23");
    // Domingo é o fim da semana que começou na segunda anterior.
    expect(next("2026-11-15", { repeat: "weekly", weekdays: [0, 1], every: 2 })).toBe("2026-11-23");
  });

  it("para depois da data final, que vale inclusive", () => {
    expect(next("2026-11-10", { repeat: "daily", until: "2026-11-11" })).toBe("2026-11-11");
    expect(next("2026-11-11", { repeat: "daily", until: "2026-11-11" })).toBeNull();
  });

  it("a primeira data cai num dia escolhido", () => {
    expect(firstTaskDay("2026-11-10", { repeat: "weekly", weekdays: [1, 4] })).toBe("2026-11-12");
    expect(firstTaskDay("2026-11-12", { repeat: "weekly", weekdays: [1, 4] })).toBe("2026-11-12");
    expect(firstTaskDay("2026-11-10", { repeat: "daily" })).toBe("2026-11-10");
  });

  it("descreve a regra em português, com a semana começando na segunda", () => {
    expect(describeRepeat({ repeat: "weekly", weekdays: [0, 4, 1] })).toBe("Toda semana (seg, qui, dom)");
    expect(describeRepeat({ repeat: "monthly", every: 2, until: "2027-03-05" })).toBe("A cada 2 meses até 05/03/2027");
    expect(describeRepeat({ repeat: "daily" })).toBe("Todo dia");
  });
});

describe("rodízio e edição na fila", () => {
  const rotating = create(1, {
    repeat: "daily", to: "family", shared: true, assignee: ANA, rotation: [ANA, BIA, CAIO],
  });

  it("cada repetição passa a vez e volta ao começo", () => {
    const result = applyOperations(EMPTY, [rotating, done(1, 2), done(2, 3), done(3, 4)]);
    expect(result.tasks.map((t) => t.assignee)).toEqual([ANA, BIA, CAIO, ANA]);
  });

  it("depois da data final não nasce outra", () => {
    const last = create(1, { repeat: "daily", until: "2026-11-10" });
    expect(applyOperations(EMPTY, [last, done(1, 2)]).tasks).toHaveLength(1);
  });

  it("editar troca a regra; sem mudar a data, o dia combinado continua", () => {
    const base: TodayData = {
      tasks: [{
        id: id(1), title: "Aluguel", dueAt: "2027-02-28T12:00:00-03:00", doneAt: null,
        createdAt: AT, repeat: "monthly", repeatDay: 31,
      }],
      habits: [],
    };
    const same = applyOperations(base, [edit(1, { dueAt: "2027-02-28T15:00:00Z", repeat: "monthly" })]);
    expect(same.tasks[0]).toMatchObject({ title: "Novo nome", repeatDay: 31 });
    const moved = applyOperations(base, [edit(1, { dueAt: "2027-03-05T12:00:00-03:00", repeat: "monthly" })]);
    expect(moved.tasks[0]!.repeatDay).toBe(5);
    const plain = applyOperations(base, [edit(1, { dueAt: null })]);
    expect(plain.tasks[0]).toMatchObject({ dueAt: null, repeat: null, repeatDay: null });
  });

  it("mudar quem vê desfaz o responsável", () => {
    const result = applyOperations(EMPTY, [
      rotating, { id: id(500), itemId: id(1), type: "setShared", shared: false },
    ]);
    expect(result.tasks[0]).toMatchObject({ assignee: null, rotation: null, shared: false });
  });
});

describe("listas criadas na fila", () => {
  const list = (n: number): Operation => ({
    id: id(400 + n), itemId: id(n), type: "createList", name: "Farmácia", priced: true, createdAt: AT,
  });
  const item = create(2, { kind: "list_item", dueAt: null, list: id(7), quantity: "2 cx" });

  it("cria, renomeia, compartilha com os itens e exclui com os itens", () => {
    const made = applyOperations(EMPTY, [list(7), list(7), item]);
    expect(made.lists).toHaveLength(1);
    expect(made.listItems![0]).toMatchObject({ list: id(7), quantity: "2 cx" });
    const shared = applyOperations(made, [
      { id: id(501), itemId: id(7), type: "renameList", name: "Remédios" },
      { id: id(502), itemId: id(7), type: "setListShared", to: "couple" },
    ]);
    expect(shared.lists![0]).toMatchObject({ name: "Remédios", space: "couple" });
    expect(shared.listItems![0]).toMatchObject({ shared: true, space: "couple" });
    const gone = applyOperations(shared, [{ id: id(503), itemId: id(7), type: "deleteList", deletedAt: AT }]);
    expect(gone.lists).toEqual([]);
    expect(gone.listItems).toEqual([]);
  });
});

describe("validação das operações novas", () => {
  const ok = (op: unknown) => operationSchema.safeParse(op).success;

  it("aceita as formas antigas e as novas", () => {
    expect(ok(create(1))).toBe(true);
    expect(ok(create(1, { repeat: "weekly", weekdays: [1], every: 2, until: "2026-12-31" }))).toBe(true);
    expect(ok(create(1, { kind: "habit", dueAt: null, timesPerWeek: 3 }))).toBe(true);
    expect(ok(edit(1, { dueAt: null }))).toBe(true);
  });

  it.each([
    ["dias da semana fora da semanal", create(1, { repeat: "daily", weekdays: [1] })],
    ["intervalo sem repetição", create(1, { every: 2 })],
    ["fim antes do começo", create(1, { repeat: "daily", until: "2026-11-09" })],
    ["responsável em tarefa privada", create(1, { assignee: ANA })],
    ["vez fora do rodízio", create(1, { to: "family", assignee: CAIO, rotation: [ANA, BIA] })],
    ["quantidade em tarefa", create(1, { quantity: "2" })],
    ["duas metas no hábito", create(1, { kind: "habit", dueAt: null, habitDays: [1], timesPerWeek: 2 })],
    ["dia da semana repetido", create(1, { repeat: "weekly", weekdays: [1, 1] })],
    ["edição repetida sem data", edit(1, { dueAt: null, repeat: "daily" })],
  ])("recusa %s", (_, op) => {
    expect(ok(op)).toBe(false);
  });
});

describe("meta do hábito", () => {
  // 2026-11-10 é terça.
  it("em dias escolhidos, os outros dias não quebram a sequência", () => {
    const goal = { weekdays: [1, 3, 5] }; // seg, qua, sex
    expect(isHabitDay("2026-11-10", goal)).toBe(false);
    expect(habitStreak(["2026-11-04", "2026-11-06", "2026-11-09"], "2026-11-10", goal)).toBe(3);
    // Quarta ainda não marcada: vale o que veio antes.
    expect(habitStreak(["2026-11-06", "2026-11-09"], "2026-11-11", goal)).toBe(2);
    expect(habitStreak(["2026-11-06"], "2026-11-11", goal)).toBe(0);
  });

  it("em vezes por semana, conta semanas com a meta cumprida", () => {
    const goal = { timesPerWeek: 2 };
    const checks = ["2026-10-26", "2026-10-28", "2026-11-02", "2026-11-08", "2026-11-09"];
    expect(checksInWeek(checks, "2026-11-10")).toBe(1);
    // A semana atual ainda não cumpriu: não quebra.
    expect(habitStreak(checks, "2026-11-10", goal)).toBe(2);
    expect(habitStreak([...checks, "2026-11-10"], "2026-11-10", goal)).toBe(3);
    expect(habitStreak(["2026-10-26", "2026-10-28"], "2026-11-10", goal)).toBe(0);
  });
});
