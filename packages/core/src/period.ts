/**
 * Períodos do dia: manhã, tarde e noite. É uma escolha da pessoa (Configurações); com ela
 * desligada, nada muda. Cada tarefa e cada hábito pode ter o seu período; a tarefa que tem
 * horário cai sozinha no período certo quando não foi escolhido outro.
 */

export const DAY_PERIODS = {
  morning: { label: "Manhã", hint: "até 11h59" },
  afternoon: { label: "Tarde", hint: "das 12h às 17h59" },
  evening: { label: "Noite", hint: "a partir das 18h" },
} as const;
export type DayPeriod = keyof typeof DAY_PERIODS;

export const DAY_PERIOD_KEYS = Object.keys(DAY_PERIODS) as DayPeriod[];

export const isDayPeriod = (value: unknown): value is DayPeriod =>
  typeof value === "string" && Object.hasOwn(DAY_PERIODS, value);

/** O período de um horário "HH:MM". */
export function periodOfTime(time: string): DayPeriod {
  const hour = Number(time.slice(0, 2));
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

interface Periodic {
  period?: DayPeriod | null;
  /** "HH:MM", só nas tarefas. */
  time?: string | null;
}

/** O escolhido; sem escolha, o do horário; sem os dois, nenhum. */
export function periodOf(item: Periodic): DayPeriod | null {
  if (item.period) return item.period;
  return item.time ? periodOfTime(item.time) : null;
}

export interface PeriodGroup<T> {
  key: DayPeriod | "none";
  label: string;
  items: T[];
}

/**
 * Separa por período, na ordem do dia, e deixa o que não tem período por último. Dentro de cada
 * grupo a ordem de entrada é mantida. Grupos vazios não aparecem.
 */
export function groupByPeriod<T extends Periodic>(items: T[]): PeriodGroup<T>[] {
  const groups: PeriodGroup<T>[] = [
    ...DAY_PERIOD_KEYS.map((key) => ({ key, label: DAY_PERIODS[key].label, items: [] as T[] })),
    { key: "none", label: "Sem período", items: [] },
  ];
  for (const item of items) {
    const key = periodOf(item) ?? "none";
    groups.find((group) => group.key === key)!.items.push(item);
  }
  return groups.filter((group) => group.items.length > 0);
}

/** Vale separar? Não quando tudo está sem período: um título solto não ajuda ninguém. */
export const worthSplitting = (groups: PeriodGroup<unknown>[]) =>
  groups.length > 1 || (groups.length === 1 && groups[0]!.key !== "none");
