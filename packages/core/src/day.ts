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

/** Prazo sem hora: gravado ao meio-dia para a data não mudar entre fusos. */
export function dueAtFromDay(day: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const parsed = new Date(`${day}T12:00:00Z`);
  const valid = !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(day);
  return valid ? `${day}T12:00:00${OFFSET}` : null;
}

export type DueStatus = "overdue" | "today" | "upcoming";

export function dueStatus(dueAt: string, now: Date = new Date()): DueStatus {
  const due = todayInSaoPaulo(new Date(dueAt));
  const today = todayInSaoPaulo(now);
  if (due === today) return "today";
  return due < today ? "overdue" : "upcoming";
}
