/** Subtarefas (RN-177): uma tarefa filha de outra, um nível só. */
import type { Task } from "./sync";

export const MAX_SUBTASKS = 30;

/** As subtarefas de uma tarefa, na ordem em que foram criadas. */
export function subtasksOf(tasks: readonly Task[], parentId: string): Task[] {
  return tasks
    .filter((task) => task.parentId === parentId)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

export interface SubtaskProgress {
  done: number;
  total: number;
}

export const subtaskProgress = (children: readonly Task[]): SubtaskProgress => ({
  done: children.filter((child) => child.doneAt).length,
  total: children.length,
});

/** Pode ganhar subtarefas: não é subtarefa, não se repete e ainda cabe mais uma. */
export function canHaveSubtasks(task: Task, children: readonly Task[]): boolean {
  return !task.parentId && !task.repeat && children.length < MAX_SUBTASKS;
}

/**
 * A subtarefa só aparece sozinha nas listas se tiver data própria; sem data, vive dentro da tarefa mãe.
 */
export const listedAlone = (task: Task): boolean => !task.parentId || Boolean(task.dueAt);
