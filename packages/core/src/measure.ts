/** Medidas do corpo (RN-142). Só da própria pessoa; nunca vão para Casal, Família ou Grupos. */
export const MEASURES = {
  weight: { label: "Peso", unit: "kg" },
  waist: { label: "Cintura", unit: "cm" },
  chest: { label: "Peito", unit: "cm" },
  hip: { label: "Quadril", unit: "cm" },
  arm: { label: "Braço", unit: "cm" },
  thigh: { label: "Coxa", unit: "cm" },
} as const;

export type MeasureKind = keyof typeof MEASURES;
export const MEASURE_KINDS = Object.keys(MEASURES) as MeasureKind[];
export const isMeasureKind = (value: unknown): value is MeasureKind =>
  typeof value === "string" && Object.hasOwn(MEASURES, value);

/** Menor e maior valor aceitos, em décimos. A mesma regra está na tabela do banco. */
export const MEASURE_MIN_X10 = 1;
export const MEASURE_MAX_X10 = 10000;

/** "72,5" ou "72.5" vira 725. Aceita uma casa decimal; o resto é recusado. */
export function parseMeasure(text: string): number | null {
  const match = /^\s*(\d{1,4})(?:[.,](\d))?\s*$/.exec(text);
  if (!match) return null;
  const value = Number(match[1]) * 10 + Number(match[2] ?? 0);
  return value >= MEASURE_MIN_X10 && value <= MEASURE_MAX_X10 ? value : null;
}

/** 725 vira "72,5"; 720 vira "72". */
export function formatMeasure(valueX10: number, kind: MeasureKind): string {
  const whole = Math.trunc(valueX10 / 10);
  const tenth = valueX10 % 10;
  return `${whole}${tenth ? `,${tenth}` : ""} ${MEASURES[kind].unit}`;
}

export interface MeasurePoint {
  day: string;
  valueX10: number;
}

export interface MeasureChange {
  /** Primeira e última medida do período, em décimos. */
  from: number;
  to: number;
  /** Positivo: subiu. Em décimos. */
  deltaX10: number;
  /** Dias entre as duas. */
  days: number;
}

const daysBetweenDates = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

/** Ordena do mais antigo ao mais novo e fica com uma medida por dia (a última entrada vale). */
export function measureSeries(points: MeasurePoint[]): MeasurePoint[] {
  const byDay = new Map<string, number>();
  for (const point of points) byDay.set(point.day, point.valueX10);
  return [...byDay].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, valueX10]) => ({ day, valueX10 }));
}

/**
 * Quanto mudou. Com `since`, compara a última medida com a primeira dentro do período (ou com a
 * última antes dele, se houver); sem nada para comparar, devolve null.
 */
export function measureChange(series: MeasurePoint[], since?: string): MeasureChange | null {
  const last = series.at(-1);
  if (!last) return null;
  const inside = since ? series.filter((p) => p.day >= since) : series;
  const before = since ? series.filter((p) => p.day < since).at(-1) : undefined;
  const first = before ?? inside[0];
  if (!first || first.day === last.day) return null;
  return {
    from: first.valueX10,
    to: last.valueX10,
    deltaX10: last.valueX10 - first.valueX10,
    days: daysBetweenDates(first.day, last.day),
  };
}

/** "-1,5 kg" ou "+2 cm"; zero vira "sem mudança". */
export function formatChange(deltaX10: number, kind: MeasureKind): string {
  if (deltaX10 === 0) return "sem mudança";
  const abs = Math.abs(deltaX10);
  const text = formatMeasure(abs, kind);
  return `${deltaX10 < 0 ? "−" : "+"}${text}`;
}
