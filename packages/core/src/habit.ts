import { weekdayOf } from "./recurrence";

/** Sem nada, o hábito é de todo dia. Os dois campos não valem juntos. */
export interface HabitGoal {
  /** Dias da semana em que o hábito vale (0 = domingo). */
  weekdays?: number[] | null;
  /** Quantas vezes por semana, em qualquer dia. */
  timesPerWeek?: number | null;
  /** Pausa (férias, doença): nesses dias o hábito não vale e a sequência não quebra. */
  pause?: HabitPause | null;
}

export interface HabitPause {
  from: string;
  to: string;
}

/** Duração máxima de uma pausa, em dias. A mesma regra está na migração da pausa. */
export const MAX_PAUSE_DAYS = 120;

export const isPaused = (day: string, pause?: HabitPause | null) =>
  !!pause && day >= pause.from && day <= pause.to;

/** Meta com quantidade e período, como "156 capítulos em 2027". */
export interface Tracker {
  target: number;
  /** O que se conta: "capítulos", "treinos". Sem isso, são "vezes". */
  unit?: string | null;
  start: string;
  end: string;
  /** each: cada pessoa a sua meta. joint: o que todas fazem soma. */
  mode: "each" | "joint";
}

/** Duração máxima de uma meta, em dias. A mesma regra está na migração do rastreador. */
export const MAX_TRACKER_DAYS = 1100;

/** Quantos dias vão de um dia ao outro, contando os dois. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1;

export type TrackerStatus = "upcoming" | "active" | "complete" | "ended";

export interface TrackerProgress {
  status: TrackerStatus;
  /** O que conta para a meta: o da própria pessoa ou, em conjunto, o de todas. */
  done: number;
  /** Só o da própria pessoa, dentro do período. */
  mine: number;
  remaining: number;
  /** Quanto já era para ter sido feito até hoje, num ritmo igual. */
  expected: number;
  /** Positivo: à frente do ritmo. Negativo: atrás. */
  ahead: number;
  /** Quanto falta por semana para chegar lá até o fim. */
  perWeek: number;
}

/** Soma o que está dentro do período da meta. */
export function amountIn(amounts: Record<string, number>, tracker: Tracker): number {
  return Object.entries(amounts).reduce(
    (total, [day, amount]) =>
      day >= tracker.start && day <= tracker.end ? total + amount : total,
    0,
  );
}

/** A mesma regra do ritmo está na função habit_tracker_behind do banco. */
export function trackerProgress(
  tracker: Tracker,
  mine: number,
  /** O que as outras pessoas fizeram; só conta numa meta em conjunto. */
  others: number,
  today: string,
): TrackerProgress {
  const done = mine + (tracker.mode === "joint" ? others : 0);
  const total = daysBetween(tracker.start, tracker.end);
  const elapsed = Math.min(Math.max(daysBetween(tracker.start, today), 0), total);
  const expected = Math.floor((tracker.target * elapsed) / total);
  const remaining = Math.max(tracker.target - done, 0);
  const status: TrackerStatus =
    remaining === 0
      ? "complete"
      : today < tracker.start
        ? "upcoming"
        : today > tracker.end
          ? "ended"
          : "active";
  const daysLeft = daysBetween(today > tracker.start ? today : tracker.start, tracker.end);
  const perWeek = daysLeft > 7 ? Math.ceil((remaining * 7) / daysLeft) : remaining;
  return { status, done, mine, remaining, expected, ahead: done - expected, perWeek };
}

function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

/** Segunda-feira da semana do dia. */
const mondayOf = (day: string) => addDays(day, -((weekdayOf(day) + 6) % 7));

export const isHabitDay = (day: string, goal: HabitGoal = {}) =>
  !isPaused(day, goal.pause) && (!goal.weekdays?.length || goal.weekdays.includes(weekdayOf(day)));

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
    // Dias pausados saem da conta da semana: a meta cai para o que ainda cabia nela, e uma semana
    // inteira de pausa nem conta nem quebra a sequência.
    const free = (week: string) =>
      [0, 1, 2, 3, 4, 5, 6].filter((n) => !isPaused(addDays(week, n), goal.pause)).length;
    const met = (week: string) => checksInWeek(checked, week) >= Math.min(goal.timesPerWeek!, free(week));
    const skipped = (week: string) => free(week) === 0;
    let week = mondayOf(today);
    if (!skipped(week) && !met(week)) week = addDays(week, -7);
    while (skipped(week) || met(week)) {
      if (!skipped(week)) streak += 1;
      week = addDays(week, -7);
      // Sem nenhuma marcação para trás, o laço de semanas puladas pararia só ao acabar o histórico.
      if (week < "2000-01-01") break;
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

export interface DaysCount {
  /** Dias, dentro do período, em que a pessoa marcou o hábito. */
  done: number;
  /** Dias em que o hábito pedia para ser feito no período (a meta em dias). */
  goal: number;
}

/**
 * Contagem de dias do período de `from` a `to` (os dois valem): quantos dias a pessoa de fato
 * fez o hábito e quantos a meta pedia. Sem meta de dias, todo dia fora de pausa conta; com dias
 * da semana, só esses; com "vezes por semana", o menor entre as vezes e os dias livres da semana.
 */
export function daysCount(
  checkedDays: Iterable<string>,
  from: string,
  to: string,
  goal: HabitGoal = {},
): DaysCount {
  if (to < from) return { done: 0, goal: 0 };
  const done = [...new Set(checkedDays)].filter((day) => day >= from && day <= to).length;
  let wanted = 0;
  if (goal.timesPerWeek) {
    for (let week = mondayOf(from); week <= to; week = addDays(week, 7)) {
      let free = 0;
      for (let n = 0; n < 7; n++) {
        const day = addDays(week, n);
        if (day >= from && day <= to && !isPaused(day, goal.pause)) free++;
      }
      wanted += Math.min(goal.timesPerWeek, free);
    }
  } else {
    for (let day = from; day <= to; day = addDays(day, 1)) if (isHabitDay(day, goal)) wanted++;
  }
  return { done, goal: wanted };
}
