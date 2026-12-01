/** Resumo dos últimos e dos próximos 7 dias, feito com o que já está no aparelho. */
import { todayInSaoPaulo } from "./day";
import { amountIn, daysBetween, trackerProgress, type Tracker, type TrackerProgress } from "./habit";
import { visibleTasks, type Habit, type Task, type TodayData } from "./sync";

export const addDaysTo = (day: string, days: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

const dayOf = (instant: string) => todayInSaoPaulo(new Date(instant));

export interface WeekHabit {
  habit: Habit;
  /** Dias que a própria pessoa marcou. */
  days: number;
  /** Quanto fez, numa meta com quantidade. */
  amount: number | null;
}

export interface WeekGoal {
  habit: Habit & { tracker: Tracker };
  progress: TrackerProgress;
  /** Dias até o fim, contando hoje. */
  daysLeft: number;
}

export interface WeekReview {
  /** O primeiro dos 7 dias que terminam hoje. */
  from: string;
  done: Task[];
  habits: WeekHabit[];
  goals: WeekGoal[];
  /** Atrasadas e as dos próximos 7 dias que são com a pessoa. */
  upcoming: Task[];
  /** Os treinos da própria pessoa nesses 7 dias. */
  workouts: { count: number; seconds: number };
}

export function weekReview(data: TodayData, today: string, userId: string): WeekReview {
  const from = addDaysTo(today, -6);
  const until = addDaysTo(today, 7);
  const inWeek = (day: string) => day >= from && day <= today;

  const done = data.tasks
    .filter((task) => task.doneAt && inWeek(dayOf(task.doneAt)))
    .sort((a, b) => Date.parse(b.doneAt!) - Date.parse(a.doneAt!));

  const habits = data.habits
    .map((habit) => {
      const days = habit.days.filter(inWeek);
      const amount = habit.tracker
        ? days.reduce((sum, day) => sum + (habit.amounts?.[day] ?? 0), 0)
        : null;
      return { habit, days: days.length, amount };
    })
    .filter((entry) => entry.days > 0)
    .sort((a, b) => b.days - a.days || a.habit.title.localeCompare(b.habit.title, "pt-BR"));

  const goals = data.habits.flatMap((habit) => {
    const { tracker } = habit;
    if (!tracker || today < tracker.start || today > tracker.end) return [];
    const others = (habit.others ?? []).reduce((sum, other) => sum + other.total, 0);
    const progress = trackerProgress(tracker, amountIn(habit.amounts ?? {}, tracker), others, today);
    return [{ habit: { ...habit, tracker }, progress, daysLeft: daysBetween(today, tracker.end) }];
  });

  const upcoming = visibleTasks(data.tasks, today).filter(
    (task) =>
      !task.doneAt &&
      task.dueAt &&
      dayOf(task.dueAt) <= until &&
      (!task.assignee || task.assignee === userId),
  );

  const trained = (data.workouts?.week ?? []).filter((w) => inWeek(dayOf(w.startedAt)));
  const workouts = {
    count: trained.length,
    seconds: trained.reduce((sum, w) => sum + w.seconds, 0),
  };

  return { from, done, habits, goals, upcoming, workouts };
}
