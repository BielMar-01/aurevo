import { z } from "zod";
import { dueAtFromDay, startOfDay, todayInSaoPaulo } from "./day";
import { MAX_CENTS } from "./money-input";
import { nextTaskDay, type TaskRepeat } from "./recurrence";

/** RN-045. */
export const LISTS = { market: "Mercado", house: "Casa", wishes: "Desejos" } as const;
export type ListKey = keyof typeof LISTS;
/** Listas em que cada item pode ter um preço estimado. */
export const PRICED_LISTS: readonly ListKey[] = ["market", "wishes"];

/** Espaços em que dá para compartilhar tarefas e listas. */
export const SHARED_SPACES = { couple: "Casal", family: "Família" } as const;
export type SharedSpace = keyof typeof SHARED_SPACES;

const sharedSpace = z.enum(["couple", "family"]);
const listKey = z.enum(["market", "house", "wishes"]);
const price = z.number().int().min(0).max(MAX_CENTS);

/**
 * Operações offline de Hoje e Listas (RN-101 e RN-104).
 * Cada uma descreve a intenção e pode ser reenviada sem mudar o resultado.
 */
const base = { id: z.guid(), itemId: z.guid() };
const instant = z.iso.datetime({ offset: true });

export const operationSchema = z.discriminatedUnion("type", [
  z
    .object({
      ...base,
      type: z.literal("create"),
      kind: z.enum(["task", "habit", "list_item"]),
      title: z.string().trim().min(1).max(200),
      dueAt: instant.nullable(),
      createdAt: instant,
      // Opcionais: filas salvas por versões anteriores não os têm.
      repeat: z.enum(["daily", "weekly", "monthly"]).optional(),
      list: listKey.optional(),
      priceCents: price.optional(),
      /** Criado já compartilhado. Sem isso, nasce "Só você" (RN-031). */
      shared: z.boolean().optional(),
      /** Em qual espaço; filas antigas só conheciam o Casal. */
      to: sharedSpace.optional(),
    })
    .refine((op) => !(op.shared || op.to) || op.kind !== "habit", "hábito não é compartilhado")
    .refine((op) => (op.kind === "list_item") === Boolean(op.list), "lista só em item de lista")
    .refine((op) => !op.repeat || (op.kind === "task" && op.dueAt !== null), "repetição pede data")
    .refine(
      (op) => op.priceCents === undefined || (op.list && PRICED_LISTS.includes(op.list)),
      "esta lista não tem preço",
    ),
  z.object({
    ...base,
    type: z.literal("setDone"),
    doneAt: instant.nullable(),
    /** Id da próxima tarefa, caso esta se repita. Vem do aparelho para valer offline. */
    nextId: z.guid().optional(),
  }),
  z.object({ ...base, type: z.literal("setPrice"), priceCents: price.nullable() }),
  /** RN-035: passa entre "Só você" e um espaço compartilhado. */
  z.object({ ...base, type: z.literal("setShared"), shared: z.boolean(), to: sharedSpace.optional() }),
  z.object({ ...base, type: z.literal("delete"), deletedAt: instant }),
  z.object({ ...base, type: z.literal("setCheck"), day: z.iso.date(), checked: z.boolean() }),
]);

export type Operation = z.infer<typeof operationSchema>;

export const SYNC_BATCH_SIZE = 50;

export const syncRequestSchema = z.object({
  /** Dono da fila: o servidor recusa se a sessão for de outra pessoa. */
  userId: z.guid(),
  /** Validadas uma a uma, para uma operação inválida não travar as outras. */
  operations: z.array(z.looseObject({ id: z.guid() })).max(SYNC_BATCH_SIZE),
});

export interface SyncResult {
  id: string;
  status: "applied" | "rejected";
}

/** Presentes só quando o item é compartilhado. */
export interface Sharing {
  shared?: boolean;
  /** Ausente no que foi guardado quando só havia o Casal. */
  space?: SharedSpace;
  /** Quem criou, quando não foi a própria pessoa. */
  author?: string | null;
  canDelete?: boolean;
}

export interface Task extends Sharing {
  id: string;
  title: string;
  dueAt: string | null;
  doneAt: string | null;
  createdAt: string;
  repeat?: TaskRepeat | null;
  /** Dia combinado de uma repetição mensal. */
  repeatDay?: number | null;
  /** A tarefa que gerou esta. */
  previousId?: string | null;
}

export interface ListItem extends Sharing {
  id: string;
  list: ListKey;
  title: string;
  priceCents: number | null;
  doneAt: string | null;
  createdAt: string;
}

export interface Habit {
  id: string;
  title: string;
  days: string[];
  createdAt: string;
}

export interface TodayData {
  tasks: Task[];
  habits: Habit[];
  /** Ausente no que foi guardado antes das listas. */
  listItems?: ListItem[];
  /** null: a pessoa não tem espaço de Casal. partnerName null: ainda sem a outra pessoa. */
  couple?: { partnerName: string | null } | null;
  /** null: a pessoa não está numa Família. */
  family?: { otherNames: string[] } | null;
}

/** Em qual espaço compartilhado o item está; null quando é só da pessoa. */
export const spaceOf = (item: Sharing): SharedSpace | null =>
  item.shared ? (item.space ?? "couple") : null;

/** O espaço pedido numa operação, aceitando o formato antigo. */
export const targetOf = (op: { shared?: boolean; to?: SharedSpace }): SharedSpace | null =>
  op.to && op.shared !== false ? op.to : op.shared ? "couple" : null;

const sharingFor = (target: SharedSpace | null) =>
  target ? { shared: true, space: target } : {};

const repeatDayOf = (dueAt: string) => Number(todayInSaoPaulo(new Date(dueAt)).slice(8));

/** Concluir uma repetida cria a próxima; reabrir remove a que ninguém usou. */
function repeatTask(tasks: Map<string, Task>, task: Task, doneAt: string | null, nextId?: string) {
  const successor = [...tasks.values()].find((other) => other.previousId === task.id);
  if (!doneAt) {
    const used =
      !successor ||
      successor.doneAt ||
      [...tasks.values()].some((other) => other.previousId === successor.id);
    if (!used) tasks.delete(successor.id);
    return;
  }
  if (successor || !nextId || !task.repeat || !task.dueAt) return;
  const dueDay = todayInSaoPaulo(new Date(task.dueAt));
  const day = nextTaskDay(
    dueDay,
    task.repeat,
    task.repeatDay ?? repeatDayOf(task.dueAt),
    todayInSaoPaulo(new Date(doneAt)),
  );
  tasks.set(nextId, {
    ...task,
    id: nextId,
    dueAt: dueAtFromDay(day),
    doneAt: null,
    createdAt: doneAt,
    previousId: task.id,
  });
}

/** Aplica a fila sobre o último estado recebido do servidor. Não altera a entrada. */
export function applyOperations(data: TodayData, operations: Operation[]): TodayData {
  const tasks = new Map(data.tasks.map((task) => [task.id, task]));
  const habits = new Map(data.habits.map((habit) => [habit.id, habit]));
  const listItems = new Map((data.listItems ?? []).map((item) => [item.id, item]));

  for (const op of operations) {
    switch (op.type) {
      case "create": {
        const { itemId: id, title, createdAt } = op;
        if (op.kind === "task") {
          if (!tasks.has(id)) {
            const repeat = op.repeat ?? null;
            tasks.set(id, {
              id,
              title,
              createdAt,
              dueAt: op.dueAt,
              doneAt: null,
              repeat,
              repeatDay: repeat === "monthly" && op.dueAt ? repeatDayOf(op.dueAt) : null,
              previousId: null,
              ...sharingFor(targetOf(op)),
            });
          }
        } else if (op.kind === "list_item") {
          if (!listItems.has(id)) {
            const priceCents = op.priceCents ?? null;
            listItems.set(id, {
              id,
              title,
              createdAt,
              list: op.list!,
              priceCents,
              doneAt: null,
              ...sharingFor(targetOf(op)),
            });
          }
        } else if (!habits.has(id)) {
          habits.set(id, { id, title, createdAt, days: [] });
        }
        break;
      }
      case "setDone": {
        const task = tasks.get(op.itemId);
        if (task) {
          tasks.set(task.id, { ...task, doneAt: op.doneAt });
          repeatTask(tasks, task, op.doneAt, op.nextId);
        }
        const item = listItems.get(op.itemId);
        if (item) listItems.set(item.id, { ...item, doneAt: op.doneAt });
        break;
      }
      case "setPrice": {
        const item = listItems.get(op.itemId);
        if (item) listItems.set(item.id, { ...item, priceCents: op.priceCents });
        break;
      }
      case "setShared": {
        const target = targetOf(op);
        const change = { shared: Boolean(target), space: target ?? undefined };
        const task = tasks.get(op.itemId);
        if (task) tasks.set(task.id, { ...task, ...change });
        const item = listItems.get(op.itemId);
        if (item) listItems.set(item.id, { ...item, ...change });
        break;
      }
      case "delete":
        tasks.delete(op.itemId);
        habits.delete(op.itemId);
        listItems.delete(op.itemId);
        break;
      case "setCheck": {
        const habit = habits.get(op.itemId);
        if (!habit) break;
        const days = new Set(habit.days);
        if (op.checked) days.add(op.day);
        else days.delete(op.day);
        habits.set(habit.id, { ...habit, days: [...days] });
        break;
      }
    }
  }

  return {
    tasks: [...tasks.values()],
    habits: [...habits.values()],
    listItems: [...listItems.values()],
    ...(data.couple === undefined ? {} : { couple: data.couple }),
    ...(data.family === undefined ? {} : { family: data.family }),
  };
}

const time = (value: string | null, fallback: number) => (value ? Date.parse(value) : fallback);

/**
 * Abertas mais as concluídas hoje, com prazo mais próximo primeiro e sem data no fim.
 * Filtrado na tela porque o cache pode ter sido salvo em outro dia.
 */
export function visibleTasks(tasks: Task[], today: string): Task[] {
  const dayStart = Date.parse(startOfDay(today));
  return tasks
    .filter((task) => !task.doneAt || Date.parse(task.doneAt) >= dayStart)
    .sort(
      (a, b) =>
        time(a.dueAt, Number.MAX_SAFE_INTEGER) - time(b.dueAt, Number.MAX_SAFE_INTEGER) ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
}

/** Repetidas que só vencem depois de hoje ficam à parte, para não encher o dia. */
export function splitTasks(tasks: Task[], today: string): { now: Task[]; later: Task[] } {
  const isLater = (task: Task) =>
    Boolean(task.repeat && !task.doneAt && task.dueAt) &&
    todayInSaoPaulo(new Date(task.dueAt!)) > today;
  return { now: tasks.filter((t) => !isLater(t)), later: tasks.filter(isLater) };
}

/** Itens de uma lista: o que falta primeiro, na ordem em que foi anotado. */
export function itemsOfList(items: ListItem[], list: ListKey): ListItem[] {
  return items
    .filter((item) => item.list === list)
    .sort(
      (a, b) =>
        Number(Boolean(a.doneAt)) - Number(Boolean(b.doneAt)) ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
}

/** RN-045: total estimado do que falta e do que já foi marcado. */
export function listTotals(items: ListItem[]) {
  const sum = (some: ListItem[]) => some.reduce((total, i) => total + (i.priceCents ?? 0), 0);
  const open = items.filter((i) => !i.doneAt);
  return {
    openCount: open.length,
    openCents: sum(open),
    doneCents: sum(items.filter((i) => i.doneAt)),
    openWithoutPrice: open.filter((i) => i.priceCents === null).length,
  };
}

export function sortHabits(habits: Habit[]): Habit[] {
  return [...habits].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}
