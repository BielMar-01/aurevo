/** Metas de vida (RN-162): juntam tarefas e hábitos da própria pessoa e, se quiser, um valor a juntar. */
export const MAX_GOALS = 30;
export const MAX_GOAL_ITEMS = 30;
export const MAX_GOAL_TITLE = 100;
export const MAX_GOAL_WHY = 300;

export interface GoalItem {
  id: string;
  kind: "task" | "habit";
  title: string;
  done: boolean;
}

export interface GoalProgress {
  tasksDone: number;
  tasksTotal: number;
  habits: number;
  /** 0 a 100; null se a meta não tem nada que se meça (só hábitos, sem valor). */
  percent: number | null;
}

/**
 * Andamento da meta: a média entre a parte das tarefas (feitas de total) e a do dinheiro (guardado
 * da meta), as que existirem. Hábitos não entram na conta: são rotina, não têm fim.
 */
export function goalProgress(
  items: readonly GoalItem[],
  money: { targetCents: number | null; savedCents: number },
): GoalProgress {
  const tasks = items.filter((i) => i.kind === "task");
  const parts: number[] = [];
  if (tasks.length) parts.push(tasks.filter((t) => t.done).length / tasks.length);
  if (money.targetCents && money.targetCents > 0) parts.push(Math.min(1, money.savedCents / money.targetCents));
  return {
    tasksDone: tasks.filter((t) => t.done).length,
    tasksTotal: tasks.length,
    habits: items.length - tasks.length,
    percent: parts.length ? Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100) : null,
  };
}

/** Dias até a data da meta (negativo se passou); null sem data. */
export function goalDaysLeft(targetDay: string | null, today: string): number | null {
  if (!targetDay) return null;
  return Math.round((Date.parse(`${targetDay}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
}

export function goalDeadlineText(daysLeft: number | null): string {
  if (daysLeft === null) return "Sem data";
  if (daysLeft === 0) return "É hoje";
  if (daysLeft === 1) return "Falta 1 dia";
  if (daysLeft > 1) return `Faltam ${daysLeft} dias`;
  return daysLeft === -1 ? "Passou há 1 dia" : `Passou há ${-daysLeft} dias`;
}
