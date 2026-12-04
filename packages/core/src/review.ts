/** Revisão semanal guiada e modo foco (RN-168 e RN-169). Tudo calculado com o que já está no aparelho. */
import { todayInSaoPaulo } from "./day";
import { visibleTasks, type Task } from "./sync";
import { addDaysTo } from "./week";

const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

/** O domingo mais recente, contando o próprio dia. */
export const lastSunday = (day: string) => addDaysTo(day, -weekday(day));

/**
 * A revisão é lembrada no domingo e na segunda, e só se ainda não foi feita desde o último domingo.
 * Quem faz a revisão num sábado ou na sexta não é incomodado depois.
 */
export function reviewDue(today: string, lastReviewDay: string | null): boolean {
  const wd = weekday(today);
  if (wd !== 0 && wd !== 1) return false;
  return !lastReviewDay || lastReviewDay < lastSunday(today);
}

/** As abertas com prazo antes de hoje, que são da pessoa ou de ninguém, da mais antiga para a mais nova. */
export function reviewOverdue(tasks: readonly Task[], today: string, userId: string): Task[] {
  return visibleTasks([...tasks], today)
    .filter(
      (task) =>
        !task.doneAt &&
        task.dueAt &&
        todayInSaoPaulo(new Date(task.dueAt)) < today &&
        (!task.assignee || task.assignee === userId),
    )
    .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!));
}

/** Durações do modo foco, em minutos. */
export const FOCUS_PRESETS = [15, 25, 45] as const;
export const FOCUS_MAX_MINUTES = 120;

export interface FocusRun {
  /** Quando acaba, em ms, se estiver correndo. */
  endsAt: number | null;
  /** O que sobrava ao pausar, em ms. */
  leftMs: number | null;
  minutes: number;
  taskId: string | null;
}

/** Quanto falta, em ms. Nunca negativo. */
export function focusLeft(run: FocusRun, now: number): number {
  if (run.endsAt !== null) return Math.max(0, run.endsAt - now);
  return Math.max(0, run.leftMs ?? run.minutes * 60_000);
}

export const startFocus = (minutes: number, taskId: string | null, now: number): FocusRun => {
  const clamped = Math.min(FOCUS_MAX_MINUTES, Math.max(1, Math.round(minutes)));
  return { endsAt: now + clamped * 60_000, leftMs: null, minutes: clamped, taskId };
};

export const pauseFocus = (run: FocusRun, now: number): FocusRun =>
  run.endsAt === null ? run : { ...run, endsAt: null, leftMs: focusLeft(run, now) };

export const resumeFocus = (run: FocusRun, now: number): FocusRun =>
  run.endsAt !== null ? run : { ...run, endsAt: now + (run.leftMs ?? run.minutes * 60_000), leftMs: null };
