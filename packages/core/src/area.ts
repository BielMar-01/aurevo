/** Área de uma tarefa ou hábito: o que não tem área é pessoal. Só "trabalho" fica guardado. */
export const AREAS = { personal: "Pessoal", work: "Trabalho" } as const;
export type Area = keyof typeof AREAS;
/** O que a pessoa escolhe ver: as duas juntas ou uma só. */
export type AreaFilter = "all" | Area;
export const AREA_FILTERS: readonly AreaFilter[] = ["all", "personal", "work"];

export const areaOf = (item: { area?: "work" | null }): Area => (item.area === "work" ? "work" : "personal");

export const isAreaFilter = (value: unknown): value is AreaFilter =>
  typeof value === "string" && (AREA_FILTERS as readonly string[]).includes(value);

/** Mantém só o que pertence à área escolhida. */
export function inArea<T extends { area?: "work" | null }>(items: readonly T[], filter: AreaFilter): T[] {
  return filter === "all" ? [...items] : items.filter((item) => areaOf(item) === filter);
}

/** Expediente: nos dias e horários marcados, Hoje abre em Trabalho; fora deles, em Pessoal. */
export interface WorkSchedule {
  on: boolean;
  /** "HH:MM". */
  from: string;
  to: string;
  /** 0 = domingo. */
  days: number[];
}

export const DEFAULT_SCHEDULE: WorkSchedule = { on: false, from: "09:00", to: "18:00", days: [1, 2, 3, 4, 5] };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Lê o que veio guardado; qualquer coisa torta volta ao padrão, desligado. */
export function parseSchedule(text: string | null): WorkSchedule {
  try {
    const raw = JSON.parse(text ?? "null") as Partial<WorkSchedule> | null;
    if (!raw || typeof raw !== "object") return DEFAULT_SCHEDULE;
    const days = Array.isArray(raw.days) ? raw.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : DEFAULT_SCHEDULE.days;
    return {
      on: raw.on === true,
      from: typeof raw.from === "string" && TIME.test(raw.from) ? raw.from : DEFAULT_SCHEDULE.from,
      to: typeof raw.to === "string" && TIME.test(raw.to) ? raw.to : DEFAULT_SCHEDULE.to,
      days,
    };
  } catch {
    return DEFAULT_SCHEDULE;
  }
}

/** A área que vale agora: Trabalho dentro do expediente, Pessoal fora dele. `weekday` e `time` são os de São Paulo. */
export function areaForNow(schedule: WorkSchedule, weekday: number, time: string): Area {
  if (!schedule.on || !schedule.days.includes(weekday)) return "personal";
  return time >= schedule.from && time < schedule.to ? "work" : "personal";
}

/** Os blocos de Hoje que a pessoa pode reordenar (no aparelho). */
export const TODAY_SECTIONS = ["tasks", "habits", "money", "lists", "workouts", "focus", "week"] as const;
export type TodaySection = (typeof TODAY_SECTIONS)[number];

/** A ordem guardada, corrigida: o que não existe sai, o que falta entra no fim na ordem de fábrica, sem repetir. */
export function orderSections(saved: unknown): TodaySection[] {
  const known = new Set<string>(TODAY_SECTIONS);
  const picked: TodaySection[] = [];
  if (Array.isArray(saved)) {
    for (const key of saved) if (typeof key === "string" && known.has(key) && !picked.includes(key as TodaySection)) picked.push(key as TodaySection);
  }
  return [...picked, ...TODAY_SECTIONS.filter((key) => !picked.includes(key))];
}
