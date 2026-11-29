/** Teto de segurança para datas muito antigas digitadas por engano. */
const MAX_OCCURRENCES = 120;

/**
 * Mesmo dia no mês seguinte. `anchorDay` é o dia combinado: uma conta do dia 31 cai no
 * último dia dos meses curtos e volta ao 31 depois. O banco repete esta regra ao pagar.
 */
export function nextMonthlyDay(day: string, anchorDay: number): string {
  const [year, month] = day.split("-").map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(anchorDay, lastDay))).toISOString().slice(0, 10);
}

export const TASK_REPEATS = {
  daily: "Todo dia",
  weekly: "Toda semana",
  monthly: "Todo mês",
} as const;

export type TaskRepeat = keyof typeof TASK_REPEATS;

/** De domingo (0) a sábado (6), como no JavaScript e no Postgres. */
export const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;

export interface RepeatRule {
  repeat: TaskRepeat;
  /** A cada quantos dias, semanas ou meses. Ausente vale 1. */
  every?: number | null;
  /** Só na repetição semanal: em quais dias da semana. */
  weekdays?: number[] | null;
  /** Último dia em que ainda repete, inclusive. */
  until?: string | null;
}

const DAY_MS = 86_400_000;
const toTime = (day: string) => Date.parse(`${day}T00:00:00Z`);
const fromTime = (time: number) => new Date(time).toISOString().slice(0, 10);
export const weekdayOf = (day: string) => new Date(toTime(day)).getUTCDay();
/** Segunda-feira da semana, em milissegundos. */
const weekStart = (time: number) => time - ((new Date(time).getUTCDay() + 6) % 7) * DAY_MS;

const weekdaysOf = (rule: RepeatRule) =>
  rule.repeat === "weekly" && rule.weekdays?.length ? rule.weekdays : null;

/** Com dias da semana escolhidos, a tarefa começa no primeiro deles a partir de `day`. */
export function firstTaskDay(day: string, rule: RepeatRule | null): string {
  const days = rule && weekdaysOf(rule);
  if (!days) return day;
  let time = toTime(day);
  while (!days.includes(new Date(time).getUTCDay())) time += DAY_MS;
  return fromTime(time);
}

function nextCandidate(dueDay: string, rule: RepeatRule, anchorDay: number, after: string): string {
  const every = rule.every ?? 1;
  if (rule.repeat === "monthly") {
    let day = dueDay;
    do {
      for (let i = 0; i < every; i++) day = nextMonthlyDay(day, anchorDay);
    } while (day <= after);
    return day;
  }
  const days = weekdaysOf(rule);
  if (days) {
    const firstWeek = weekStart(toTime(dueDay));
    let time = toTime(after);
    for (;;) {
      time += DAY_MS;
      // Com "a cada N semanas", as semanas contam a partir da semana do prazo.
      const week = (weekStart(time) - firstWeek) / (7 * DAY_MS);
      if (days.includes(new Date(time).getUTCDay()) && week % every === 0) return fromTime(time);
    }
  }
  const step = (rule.repeat === "weekly" ? 7 : 1) * every;
  const steps = Math.floor((toTime(after) - toTime(dueDay)) / DAY_MS / step) + 1;
  return fromTime(toTime(dueDay) + steps * step * DAY_MS);
}

/**
 * Próxima data de uma tarefa repetida: a primeira depois do prazo e também depois do dia em
 * que foi concluída. Diferente das contas, repetições perdidas não se acumulam. Devolve null
 * quando a repetição terminou. O banco repete esta regra em next_task_due.
 */
export function nextTaskDay(
  dueDay: string,
  rule: RepeatRule,
  anchorDay: number,
  doneDay: string,
): string | null {
  const after = doneDay > dueDay ? doneDay : dueDay;
  const day = nextCandidate(dueDay, rule, anchorDay, after);
  return rule.until && day > rule.until ? null : day;
}

const UNITS: Record<TaskRepeat, string> = { daily: "dias", weekly: "semanas", monthly: "meses" };

/** "Toda semana (seg, qui)", "A cada 2 meses até 10/12". */
export function describeRepeat(rule: RepeatRule): string {
  const every = rule.every ?? 1;
  const base = every > 1 ? `A cada ${every} ${UNITS[rule.repeat]}` : TASK_REPEATS[rule.repeat];
  const days = weekdaysOf(rule);
  // A semana é lida de segunda a domingo.
  const names = days && [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WEEKDAYS[d]);
  const until = rule.until && `${rule.until.slice(8)}/${rule.until.slice(5, 7)}/${rule.until.slice(0, 4)}`;
  return `${base}${names ? ` (${names.join(", ")})` : ""}${until ? ` até ${until}` : ""}`;
}

/** Quantos vencimentos de uma conta mensal em aberto caem até `until`, inclusive. */
export function occurrencesUntil(dueDay: string, anchorDay: number, until: string): number {
  let count = 0;
  for (let day = dueDay; day <= until && count < MAX_OCCURRENCES; count++) {
    day = nextMonthlyDay(day, anchorDay);
  }
  return count;
}

export const BILL_REPEATS = {
  weekly: "Toda semana",
  monthly: "Todo mês",
  yearly: "Todo ano",
} as const;

export type BillRepeat = keyof typeof BILL_REPEATS;

export interface BillRule {
  repeat: BillRepeat;
  every?: number | null;
  /** Último vencimento possível, inclusive. */
  until?: string | null;
}

/**
 * O vencimento seguinte de uma conta, ou null quando a repetição terminou. Diferente das
 * tarefas, cada vencimento conta, mesmo atrasado. O banco repete esta regra em next_bill_due.
 */
export function nextBillDay(dueDay: string, rule: BillRule, anchorDay: number): string | null {
  const every = rule.every ?? 1;
  let day = dueDay;
  if (rule.repeat === "weekly") {
    day = fromTime(toTime(dueDay) + 7 * every * DAY_MS);
  } else {
    const months = every * (rule.repeat === "yearly" ? 12 : 1);
    for (let i = 0; i < months; i++) day = nextMonthlyDay(day, anchorDay);
  }
  return rule.until && day > rule.until ? null : day;
}

const BILL_UNITS: Record<BillRepeat, string> = { weekly: "semanas", monthly: "meses", yearly: "anos" };

export function describeBillRule(rule: BillRule): string {
  const every = rule.every ?? 1;
  const base = every > 1 ? `A cada ${every} ${BILL_UNITS[rule.repeat]}` : BILL_REPEATS[rule.repeat];
  const until = rule.until && `${rule.until.slice(8)}/${rule.until.slice(5, 7)}/${rule.until.slice(0, 4)}`;
  return `${base}${until ? ` até ${until}` : ""}`;
}

/** Os vencimentos de uma conta em aberto até `until`, contando os que ainda não foram criados. */
export function billDaysUntil(
  dueDay: string,
  rule: BillRule | null,
  anchorDay: number,
  until: string,
): string[] {
  const days: string[] = [];
  let day: string | null = dueDay;
  while (day && day <= until && days.length < MAX_OCCURRENCES) {
    days.push(day);
    day = rule ? nextBillDay(day, rule, anchorDay) : null;
  }
  return days;
}
