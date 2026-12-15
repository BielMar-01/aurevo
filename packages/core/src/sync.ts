export * from "./sync-operations";
export * from "./today-data";
export * from "./apply-operations";
export * from "./task-skip";
import { startOfDay, todayInSaoPaulo } from "./day";
import type { ListItem, Task } from "./today-data";
import type { Habit } from "./today-data";

/** Ordem do prazo: por dia; no mesmo dia, quem tem horário vem primeiro, na ordem dele. */
const dueKey = (task: Task) =>
  task.dueAt ? `${todayInSaoPaulo(new Date(task.dueAt))} ${task.time ?? "99:99"}` : "9999";

/**
 * Abertas mais as concluídas hoje, com prazo mais próximo primeiro e sem data no fim.
 * Filtrado na tela porque o cache pode ter sido salvo em outro dia.
 */
export function visibleTasks(tasks: Task[], today: string): Task[] {
  const dayStart = Date.parse(startOfDay(today));
  return tasks
    .filter((task) => !task.doneAt || Date.parse(task.doneAt) >= dayStart)
    // Subtarefa sem data vive dentro da tarefa mãe; com data, aparece também sozinha.
    .filter((task) => !task.parentId || Boolean(task.dueAt))
    .sort(
      (a, b) =>
        dueKey(a).localeCompare(dueKey(b)) || Date.parse(a.createdAt) - Date.parse(b.createdAt),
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
export function itemsOfList(items: ListItem[], list: string): ListItem[] {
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
