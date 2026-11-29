import { weekdayOf } from "./recurrence";

/** Sem nada, o hábito é de todo dia. Os dois campos não valem juntos. */
export interface HabitGoal {
  /** Dias da semana em que o hábito vale (0 = domingo). */
  weekdays?: number[] | null;
  /** Quantas vezes por semana, em qualquer dia. */
  timesPerWeek?: number | null;
}

function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

/** Segunda-feira da semana do dia. */
const mondayOf = (day: string) => addDays(day, -((weekdayOf(day) + 6) % 7));

export const isHabitDay = (day: string, goal: HabitGoal = {}) =>
  !goal.weekdays?.length || goal.weekdays.includes(weekdayOf(day));

/** Quantas vezes foi marcado na semana (de segunda a domingo) do dia. */
export function checksInWeek(checkedDays: Iterable<string>, day: string): number {
  const monday = mondayOf(day);
  const sunday = addDays(monday, 6);
  return [...new Set(checkedDays)].filter((d) => d >= monday && d <= sunday).length;
}

/**
 * Sequência (RN-041). Em dias: conta os dias seguidos em que o hábito valia; enquanto hoje não
 * é marcado, a sequência anterior continua valendo. Com "vezes por semana", conta semanas
 * seguidas com a meta cumprida; a semana atual não quebra a sequência enquanto não termina.
 */
export function habitStreak(
  checkedDays: Iterable<string>,
  today: string,
  goal: HabitGoal = {},
): number {
  const checked = new Set(checkedDays);
  let streak = 0;

  if (goal.timesPerWeek) {
    const met = (week: string) => checksInWeek(checked, week) >= goal.timesPerWeek!;
    let week = mondayOf(today);
    if (!met(week)) week = addDays(week, -7);
    while (met(week)) {
      streak += 1;
      week = addDays(week, -7);
    }
    return streak;
  }

  const previous = (day: string) => {
    let before = addDays(day, -1);
    while (!isHabitDay(before, goal)) before = addDays(before, -1);
    return before;
  };
  let day = isHabitDay(today, goal) && checked.has(today) ? today : previous(today);
  while (checked.has(day)) {
    streak += 1;
    day = previous(day);
  }
  return streak;
}
