import { z } from "zod";
import { startOfDay } from "./day";

/**
 * Operações offline da tela Hoje (RN-101 e RN-104).
 * Cada uma descreve a intenção e pode ser reenviada sem mudar o resultado.
 */
const base = { id: z.guid(), itemId: z.guid() };
const instant = z.iso.datetime({ offset: true });

export const operationSchema = z.discriminatedUnion("type", [
  z.object({
    ...base,
    type: z.literal("create"),
    kind: z.enum(["task", "habit"]),
    title: z.string().trim().min(1).max(200),
    dueAt: instant.nullable(),
    createdAt: instant,
  }),
  z.object({ ...base, type: z.literal("setDone"), doneAt: instant.nullable() }),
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

export interface Task {
  id: string;
  title: string;
  dueAt: string | null;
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
}

/** Aplica a fila sobre o último estado recebido do servidor. Não altera a entrada. */
export function applyOperations(data: TodayData, operations: Operation[]): TodayData {
  const tasks = new Map(data.tasks.map((task) => [task.id, task]));
  const habits = new Map(data.habits.map((habit) => [habit.id, habit]));

  for (const op of operations) {
    switch (op.type) {
      case "create": {
        const { itemId: id, title, createdAt } = op;
        if (op.kind === "task") {
          if (!tasks.has(id)) {
            tasks.set(id, { id, title, createdAt, dueAt: op.dueAt, doneAt: null });
          }
        } else if (!habits.has(id)) {
          habits.set(id, { id, title, createdAt, days: [] });
        }
        break;
      }
      case "setDone": {
        const task = tasks.get(op.itemId);
        if (task) tasks.set(task.id, { ...task, doneAt: op.doneAt });
        break;
      }
      case "delete":
        tasks.delete(op.itemId);
        habits.delete(op.itemId);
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

  return { tasks: [...tasks.values()], habits: [...habits.values()] };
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

export function sortHabits(habits: Habit[]): Habit[] {
  return [...habits].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}
