/** Visão do ano de uma meta: etapas por mês, previsão, gráfico e resumo. */
import { amountIn, daysBetween, type Tracker } from "./habit";

const shift = (day: string, by: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
const earlier = (a: string, b: string) => (a < b ? a : b);
const later = (a: string, b: string) => (a > b ? a : b);

/** Quanto já era para estar feito ao fim de um dia, num ritmo igual. */
export function expectedBy(tracker: Tracker, day: string): number {
  const total = daysBetween(tracker.start, tracker.end);
  const elapsed = Math.min(Math.max(daysBetween(tracker.start, day), 0), total);
  return Math.floor((tracker.target * elapsed) / total);
}

/** Soma de dois registros por dia (o meu e o das outras pessoas, numa meta em conjunto). */
export function addByDay(
  a: Record<string, number>,
  b: Record<string, number> = {},
): Record<string, number> {
  const sum = { ...a };
  for (const [day, amount] of Object.entries(b)) sum[day] = (sum[day] ?? 0) + amount;
  return sum;
}

export interface MonthStage {
  /** AAAA-MM. */
  month: string;
  done: number;
  /** A etapa do mês inteiro. A soma das etapas é a meta. */
  expected: number;
  /** No mês em andamento, quanto já era para ter sido feito até hoje. */
  expectedSoFar: number;
  state: "past" | "current" | "future";
}

export function monthlyStages(
  tracker: Tracker,
  byDay: Record<string, number>,
  today: string,
): MonthStage[] {
  const stages: MonthStage[] = [];
  let cursor = tracker.start;
  while (cursor <= tracker.end) {
    const month = cursor.slice(0, 7);
    const [year, number] = month.split("-").map(Number) as [number, number];
    const lastOfMonth = new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10);
    const last = earlier(lastOfMonth, tracker.end);
    const before = expectedBy(tracker, shift(cursor, -1));
    const state = today > last ? "past" : today < cursor ? "future" : "current";
    stages.push({
      month,
      done: amountIn(byDay, { ...tracker, start: cursor, end: last }),
      expected: expectedBy(tracker, last) - before,
      expectedSoFar: state === "future" ? 0 : expectedBy(tracker, earlier(today, last)) - before,
      state,
    });
    cursor = shift(lastOfMonth, 1);
  }
  return stages;
}

export type Forecast =
  /** No ritmo de agora, a meta se completa neste dia, ainda no prazo. */
  | { kind: "finishes"; day: string }
  /** No ritmo de agora, chega a este total até o fim do período. */
  | { kind: "reaches"; amount: number };

/** Só depois de uma semana e com algo feito: antes disso, qualquer previsão seria chute. */
export function forecast(tracker: Tracker, done: number, today: string): Forecast | null {
  if (done <= 0 || done >= tracker.target || today > tracker.end) return null;
  const elapsed = daysBetween(tracker.start, today);
  if (elapsed < 7) return null;
  const rate = done / elapsed;
  const day = shift(today, Math.ceil((tracker.target - done) / rate));
  return day <= tracker.end
    ? { kind: "finishes", day }
    : { kind: "reaches", amount: Math.floor(rate * daysBetween(tracker.start, tracker.end)) };
}

/** O total acumulado ao fim de cada semana do período, até hoje, para o gráfico. */
export function cumulative(
  tracker: Tracker,
  byDay: Record<string, number>,
  today: string,
): { day: string; total: number }[] {
  const last = earlier(today, tracker.end);
  if (last < tracker.start) return [];
  const points: { day: string; total: number }[] = [];
  for (let day = shift(tracker.start, 6); ; day = shift(day, 7)) {
    const until = earlier(day, last);
    points.push({ day: until, total: amountIn(byDay, { ...tracker, end: until }) });
    if (until === last) return points;
  }
}

export interface YearSummary {
  total: number;
  /** Dias com alguma marcação. */
  days: number;
  /** AAAA-MM com o maior total; null sem marcações. */
  bestMonth: string | null;
  /** Maior número de dias seguidos com marcação. */
  longestRun: number;
}

export function yearSummary(byDay: Record<string, number>, year: number): YearSummary {
  const marked = Object.keys(byDay)
    .filter((day) => day.startsWith(`${year}-`) && byDay[day]! > 0)
    .sort();
  const months = new Map<string, number>();
  let run = 0;
  let longestRun = 0;
  let total = 0;
  for (const [index, day] of marked.entries()) {
    total += byDay[day]!;
    months.set(day.slice(0, 7), (months.get(day.slice(0, 7)) ?? 0) + byDay[day]!);
    run = index > 0 && shift(marked[index - 1]!, 1) === day ? run + 1 : 1;
    longestRun = Math.max(longestRun, run);
  }
  const best = [...months].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return { total, days: marked.length, bestMonth: best?.[0] ?? null, longestRun };
}

/** A mesma data um ano depois; 29 de fevereiro vira 28. */
function nextYear(day: string): string {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  const lastOfMonth = new Date(Date.UTC(year + 1, month, 0)).getUTCDate();
  return `${year + 1}-${String(month).padStart(2, "0")}-${String(Math.min(date, lastOfMonth)).padStart(2, "0")}`;
}

/**
 * O período seguinte de uma meta, para repetir. Avança um ano por vez até não ficar no passado
 * nem se sobrepor ao período anterior.
 */
export function repeatPeriod(tracker: Tracker, today: string): Tracker {
  let { start, end } = tracker;
  do {
    start = nextYear(start);
    end = nextYear(end);
  } while (end < today || start <= tracker.end);
  return { ...tracker, start: later(start, tracker.start), end };
}
