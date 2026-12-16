import { startOfDay, todayInSaoPaulo } from "./day";
import type { Task } from "./today-data";

export interface DoneDay {
  /** AAAA-MM-DD, no fuso de São Paulo. */
  day: string;
  tasks: Task[];
}

/**
 * As tarefas concluídas antes de hoje, do dia mais recente para o mais antigo (D3). Dentro do dia,
 * a última concluída vem primeiro. `today` é AAAA-MM-DD.
 */
export function doneBeforeToday(tasks: readonly Task[], today: string): DoneDay[] {
  const dayStart = Date.parse(startOfDay(today));
  const byDay = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.doneAt || Date.parse(task.doneAt) >= dayStart) continue;
    const day = todayInSaoPaulo(new Date(task.doneAt));
    byDay.set(day, [...(byDay.get(day) ?? []), task]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, list]) => ({ day, tasks: list.sort((a, b) => Date.parse(b.doneAt!) - Date.parse(a.doneAt!)) }));
}
