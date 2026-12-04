/** Saúde leve (RN-160): água, sono e humor. Só da própria pessoa; nunca vão para Casal, Família ou Grupos. */
export const HEALTH = {
  water: { label: "Água", unit: "copos", min: 0, max: 40 },
  // Em décimos de hora.
  sleep: { label: "Sono", unit: "h", min: 5, max: 240 },
  mood: { label: "Humor", unit: "", min: 1, max: 5 },
} as const;

export type HealthKind = keyof typeof HEALTH;
export const HEALTH_KINDS = Object.keys(HEALTH) as HealthKind[];
export const isHealthKind = (value: unknown): value is HealthKind =>
  typeof value === "string" && Object.hasOwn(HEALTH, value);

export const MOOD_LABELS = ["Muito mal", "Mal", "Mais ou menos", "Bem", "Muito bem"] as const;
/** Meta de referência de água por dia, em copos (só uma régua; cada pessoa tem a sua). */
export const WATER_GOAL = 8;

export interface HealthPoint {
  day: string;
  value: number;
}

/** "7,5" ou "7.5" vira 75 (décimos de hora); fora de 0,5 a 24 h vira null. */
export function parseSleep(text: string): number | null {
  const match = /^\s*(\d{1,2})(?:[.,](\d))?\s*$/.exec(text);
  if (!match) return null;
  const value = Number(match[1]) * 10 + Number(match[2] ?? 0);
  return value >= HEALTH.sleep.min && value <= HEALTH.sleep.max ? value : null;
}

/** Valida e normaliza um valor já numérico do tipo informado. */
export function isHealthValue(kind: HealthKind, value: number): boolean {
  return Number.isInteger(value) && value >= HEALTH[kind].min && value <= HEALTH[kind].max;
}

export function formatHealth(kind: HealthKind, value: number): string {
  if (kind === "water") return `${value} ${value === 1 ? "copo" : "copos"}`;
  if (kind === "mood") return MOOD_LABELS[value - 1] ?? "";
  const whole = Math.trunc(value / 10);
  const tenth = value % 10;
  return `${whole}${tenth ? `,${tenth}` : ""} h`;
}

const shift = (day: string, days: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Os `days` dias que terminam em `today`, do mais antigo ao mais novo, com o valor (ou null). */
export function healthDays(points: HealthPoint[], today: string, days: number): { day: string; value: number | null }[] {
  const byDay = new Map(points.map((p) => [p.day, p.value]));
  return Array.from({ length: days }, (_, i) => {
    const day = shift(today, i - (days - 1));
    return { day, value: byDay.get(day) ?? null };
  });
}

/** Média só dos dias com registro (arredondada); null sem nenhum. Humor e sono mantêm a escala própria. */
export function healthAverage(points: HealthPoint[], today: string, days: number): number | null {
  const filled = healthDays(points, today, days).flatMap((d) => (d.value === null ? [] : [d.value]));
  if (!filled.length) return null;
  return Math.round(filled.reduce((a, b) => a + b, 0) / filled.length);
}
