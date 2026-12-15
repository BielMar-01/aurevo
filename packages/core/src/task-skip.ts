/**
 * "Pular esta vez" numa tarefa que se repete (RN-208): em vez de concluir ou adiar, a tarefa vai
 * direto para a próxima data da regra, sem contar como feita. É só uma mudança de prazo.
 */
import { dueAtFromDay, todayInSaoPaulo } from "./day";
import { nextTaskDay } from "./recurrence";
import { repeatDayOf, ruleOf } from "./apply-operations";
import type { Task } from "./today-data";

/**
 * O dia para onde a tarefa vai ao ser pulada: a primeira data da regra depois do prazo e depois de
 * hoje (uma tarefa atrasada não volta para o passado). null quando não dá para pular: a tarefa já
 * foi feita, não tem prazo nem repetição, ainda não venceu ou a repetição terminou.
 */
export function skipTarget(task: Task, today: string): string | null {
  const rule = ruleOf(task);
  if (!rule || !task.dueAt || task.doneAt) return null;
  const dueDay = todayInSaoPaulo(new Date(task.dueAt));
  // Pular é para o que é de hoje ou está atrasado; o que vence depois já está "para depois".
  if (dueDay > today) return null;
  return nextTaskDay(dueDay, rule, task.repeatDay ?? repeatDayOf(task.dueAt), today);
}

/** O prazo (com o horário da tarefa) depois de pular, para a fila. */
export const skippedDueAt = (task: Task, day: string) => dueAtFromDay(day, task.time);
