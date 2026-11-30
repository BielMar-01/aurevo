/** Datas do produto no fuso de São Paulo (sem horário de verão desde 2019). */
const OFFSET = "-03:00";

/** Data de hoje em São Paulo, no formato AAAA-MM-DD. */
export function todayInSaoPaulo(now: Date = new Date()): string {
  return new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Primeiro instante do dia em São Paulo. */
export function startOfDay(day: string): string {
  return `${day}T00:00:00${OFFSET}`;
}

/** "HH:MM", o horário opcional de uma tarefa. */
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** O horário em São Paulo de um instante, no formato HH:MM. */
export function timeInSaoPaulo(instant: string): string {
  return new Date(Date.parse(instant) - 3 * 60 * 60 * 1000).toISOString().slice(11, 16);
}

/** "15:00" vira "15h"; "15:30" vira "15h30". */
export const timeLabel = (time: string) => `${Number(time.slice(0, 2))}h${time.slice(3) === "00" ? "" : time.slice(3)}`;

const plusDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Para onde uma tarefa pode ser adiada: amanhã e a segunda-feira que vem. */
export function snoozeOptions(today: string): { label: string; day: string }[] {
  const tomorrow = plusDays(today, 1);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const monday = plusDays(today, ((8 - weekday) % 7) || 7);
  return [
    { label: "Amanhã", day: tomorrow },
    // No domingo, a semana que vem começa amanhã: uma opção basta.
    ...(monday === tomorrow ? [] : [{ label: "Próxima semana", day: monday }]),
  ];
}

/** Sem horário, o prazo é gravado ao meio-dia para a data não mudar entre fusos. */
export function dueAtFromDay(day: string, time?: string | null): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const parsed = new Date(`${day}T12:00:00Z`);
  const valid = !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(day);
  return valid ? `${day}T${time ?? "12:00"}:00${OFFSET}` : null;
}

export type DueStatus = "overdue" | "today" | "upcoming";

export function dueStatus(dueAt: string, now: Date = new Date()): DueStatus {
  const due = todayInSaoPaulo(new Date(dueAt));
  const today = todayInSaoPaulo(now);
  if (due === today) return "today";
  return due < today ? "overdue" : "upcoming";
}
