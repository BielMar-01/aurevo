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
