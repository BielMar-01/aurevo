/**
 * Agenda: as tarefas e as metas vistas por dia. Um compromisso é uma tarefa com data e, se tiver,
 * horário: o lembrete, a repetição e o compartilhamento são os mesmos.
 */
import { todayInSaoPaulo } from "./day";
import { addDaysTo } from "./week";
import type { Habit, Task, TodayData } from "./sync";

export interface GoalEnd {
  id: string;
  title: string;
  /** AAAA-MM-DD do último dia da meta. */
  day: string;
  habit: Habit;
}

export interface AgendaDay {
  day: string;
  tasks: Task[];
  goals: GoalEnd[];
}

const dayOf = (instant: string) => todayInSaoPaulo(new Date(instant));

/** Do horário mais cedo ao mais tarde; sem horário vem depois, na ordem em que foi criada. */
const byTime = (a: Task, b: Task) =>
  (a.time ?? "99:99").localeCompare(b.time ?? "99:99") ||
  Date.parse(a.createdAt) - Date.parse(b.createdAt);

/** Tudo o que tem data, agrupado por dia. */
export function agendaByDay(data: TodayData): Map<string, AgendaDay> {
  const days = new Map<string, AgendaDay>();
  const at = (day: string) => {
    const known = days.get(day);
    if (known) return known;
    const created = { day, tasks: [], goals: [] } satisfies AgendaDay;
    days.set(day, created);
    return created;
  };
  for (const task of data.tasks) if (task.dueAt) at(dayOf(task.dueAt)).tasks.push(task);
  for (const habit of data.habits) {
    if (habit.tracker) {
      at(habit.tracker.end).goals.push({ id: habit.id, title: habit.title, day: habit.tracker.end, habit });
    }
  }
  for (const entry of days.values()) entry.tasks.sort(byTime);
  return days;
}

/** As abertas com data que já passou, da mais antiga para a mais nova. */
export function overdueTasks(data: TodayData, today: string): Task[] {
  return data.tasks
    .filter((task) => !task.doneAt && task.dueAt && dayOf(task.dueAt) < today)
    .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!));
}

/** Os dias de hoje em diante, até `span` dias, que têm alguma coisa. */
export function upcomingDays(data: TodayData, today: string, span = 30): AgendaDay[] {
  const last = addDaysTo(today, span);
  return [...agendaByDay(data).values()]
    .filter((entry) => entry.day >= today && entry.day <= last)
    .sort((a, b) => a.day.localeCompare(b.day));
}

export interface MonthCell {
  day: string;
  /** Só tarefas ainda abertas. */
  open: number;
  done: number;
  goals: number;
}

/** O mês em semanas de domingo a sábado; null nos dias vazios das pontas. */
export function monthWeeks(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const lead = new Date(`${first}T12:00:00Z`).getUTCDay();
  const length = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** O resumo de um dia para a grade do mês. */
export function cellOf(days: Map<string, AgendaDay>, day: string): MonthCell {
  const entry = days.get(day);
  return {
    day,
    open: entry?.tasks.filter((task) => !task.doneAt).length ?? 0,
    done: entry?.tasks.filter((task) => task.doneAt).length ?? 0,
    goals: entry?.goals.length ?? 0,
  };
}

/** "2026-12" andando para frente ou para trás. */
export function shiftMonthKey(month: string, by: number): string {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}
