import { describe, expect, it } from "vitest";
import { nextTaskDay } from "./recurrence";
import {
  applyOperations,
  itemsOfList,
  listTotals,
  operationSchema,
  spaceOf,
  splitTasks,
  targetOf,
  type Operation,
  type TodayData,
} from "./sync";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const AT = "2026-11-10T15:00:00Z";
const EMPTY: TodayData = { tasks: [], habits: [] };

const create = (n: number, extra: Record<string, unknown>): Operation =>
  ({
    id: id(100 + n),
    itemId: id(n),
    type: "create",
    kind: "task",
    title: `Item ${n}`,
    dueAt: null,
    createdAt: AT,
    ...extra,
  }) as Operation;
const done = (n: number, doneAt: string | null, nextId?: number): Operation => ({
  id: id(200 + n),
  itemId: id(n),
  type: "setDone",
  doneAt,
  ...(nextId ? { nextId: id(nextId) } : {}),
});

describe("nextTaskDay", () => {
  it.each([
    ["daily", "2026-11-10", "2026-11-10", "2026-11-11"],
    ["daily", "2026-11-01", "2026-11-10", "2026-11-11"], // atrasada: não acumula
    ["daily", "2026-11-15", "2026-11-10", "2026-11-16"], // adiantada
    ["weekly", "2026-11-10", "2026-11-10", "2026-11-17"],
    ["weekly", "2026-10-06", "2026-11-10", "2026-11-17"], // mantém o dia da semana
    ["monthly", "2026-11-10", "2026-11-10", "2026-12-10"],
    ["monthly", "2026-08-10", "2026-11-10", "2026-12-10"],
    ["daily", "1900-01-01", "2026-12-31", "2027-01-01"],
  ] as const)("%s: prazo %s concluída em %s vai para %s", (repeat, due, doneDay, next) => {
    expect(nextTaskDay(due, { repeat }, Number(due.slice(8)), doneDay)).toBe(next);
  });
});

describe("tarefa repetida na fila", () => {
  const weekly = create(1, { repeat: "weekly", dueAt: "2026-11-10T12:00:00-03:00" });

  it("concluir cria a próxima com o id escolhido no aparelho, uma vez só", () => {
    const result = applyOperations(EMPTY, [weekly, done(1, AT, 2), done(1, AT, 3)]);
    expect(result.tasks).toHaveLength(2);
    expect(result.tasks[1]).toMatchObject({
      id: id(2),
      previousId: id(1),
      repeat: "weekly",
      doneAt: null,
      dueAt: "2026-11-17T12:00:00-03:00",
    });
    // Reaplicar sobre o que o servidor já devolveu não duplica.
    expect(applyOperations(result, [done(1, AT, 3)]).tasks).toHaveLength(2);
  });

  it("reabrir remove a próxima que ninguém usou", () => {
    const result = applyOperations(EMPTY, [weekly, done(1, AT, 2), done(1, null)]);
    expect(result.tasks.map((t) => t.id)).toEqual([id(1)]);
  });

  it("reabrir mantém a próxima já concluída", () => {
    const result = applyOperations(EMPTY, [weekly, done(1, AT, 2), done(2, AT, 3), done(1, null)]);
    expect(result.tasks.map((t) => t.id).sort()).toEqual([id(1), id(2), id(3)]);
  });

  it("a repetida que vence depois sai da lista do dia", () => {
    const { tasks } = applyOperations(EMPTY, [weekly, done(1, AT, 2)]);
    const { now, later } = splitTasks(tasks, "2026-11-10");
    expect(now.map((t) => t.id)).toEqual([id(1)]);
    expect(later.map((t) => t.id)).toEqual([id(2)]);
    expect(splitTasks(tasks, "2026-11-17").later).toEqual([]);
  });
});

describe("listas", () => {
  const market = (n: number, priceCents?: number) =>
    create(n, { kind: "list_item", list: "market", priceCents });

  it("cria, marca, muda o preço e soma o total estimado", () => {
    const { listItems = [] } = applyOperations(EMPTY, [
      market(1, 500),
      market(2, 1_000),
      market(3),
      create(4, { kind: "list_item", list: "house" }),
      done(1, AT),
      { id: id(300), itemId: id(2), type: "setPrice", priceCents: 1_200 },
    ]);
    const items = itemsOfList(listItems, "market");
    expect(items.map((i) => i.id)).toEqual([id(2), id(3), id(1)]);
    expect(listTotals(items)).toEqual({
      openCount: 2,
      openCents: 1_200,
      doneCents: 500,
      openWithoutPrice: 1,
    });
  });

  it("excluir tira da lista", () => {
    const result = applyOperations(EMPTY, [
      market(1),
      { id: id(301), itemId: id(1), type: "delete", deletedAt: AT },
    ]);
    expect(result.listItems).toEqual([]);
  });

  it.each([
    ["item sem lista", { kind: "list_item" }],
    ["tarefa com lista", { list: "market" }],
    ["preço na lista da casa", { kind: "list_item", list: "house", priceCents: 1 }],
    ["preço negativo", { kind: "list_item", list: "market", priceCents: -1 }],
    ["preço quebrado", { kind: "list_item", list: "market", priceCents: 1.5 }],
    ["repetição sem data", { repeat: "daily" }],
    ["hábito com repetição", { kind: "habit", repeat: "daily", dueAt: AT }],
  ])("recusa %s", (_, extra) => {
    expect(operationSchema.safeParse(create(1, extra)).success).toBe(false);
  });

  it("compartilha, volta a ser só seu e preserva o casal conhecido", () => {
    const share = (shared: boolean): Operation => ({ id: id(400), itemId: id(1), type: "setShared", shared });
    const base = { ...EMPTY, couple: { partnerName: "Bia" } };
    const shared = applyOperations(base, [market(1), share(true)]);
    expect(shared.listItems![0]!.shared).toBe(true);
    expect(shared.couple).toEqual({ partnerName: "Bia" });
    expect(applyOperations(shared, [share(false)]).listItems![0]!.shared).toBe(false);
  });

  it("a próxima de uma repetida compartilhada continua compartilhada", () => {
    const { tasks } = applyOperations(EMPTY, [
      create(1, { repeat: "daily", dueAt: "2026-11-10T12:00:00-03:00", shared: true }),
      done(1, AT, 2),
    ]);
    expect(tasks.map((t) => t.shared)).toEqual([true, true]);
  });

  it("vai para a Família, e filas antigas continuam significando Casal", () => {
    const { listItems = [] } = applyOperations(EMPTY, [
      create(1, { kind: "list_item", list: "market", to: "family" }),
      create(2, { kind: "list_item", list: "market", shared: true }),
      create(3, { kind: "list_item", list: "market" }),
    ]);
    expect(listItems.map(spaceOf)).toEqual(["family", "couple", null]);
    // Guardado antes de existir a Família.
    expect(spaceOf({ shared: true })).toBe("couple");
    const move = (shared: boolean, to?: "family"): Operation =>
      ({ id: id(401), itemId: id(3), type: "setShared", shared, ...(to ? { to } : {}) });
    expect(spaceOf(applyOperations({ ...EMPTY, listItems }, [move(true, "family")]).listItems![2]!)).toBe("family");
    expect(targetOf({ shared: false, to: "family" })).toBeNull();
  });

  it("hábito também pode nascer compartilhado", () => {
    const op = create(1, { kind: "habit", shared: true, to: "couple" });
    expect(operationSchema.safeParse(op).success).toBe(true);
    expect(applyOperations(EMPTY, [op]).habits[0]).toMatchObject({ shared: true, space: "couple" });
  });

  it("aceita operações guardadas por versões anteriores", () => {
    expect(operationSchema.safeParse(create(1, {})).success).toBe(true);
    expect(operationSchema.safeParse(done(1, AT)).success).toBe(true);
  });
});
