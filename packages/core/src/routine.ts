import type { DayPeriod } from "./period";

/** Rotinas (RN-152): um conjunto de tarefas de uma parte do dia, criadas de uma vez e repetidas. */
export const MAX_ROUTINE_TASKS = 15;
export const MAX_ROUTINE_TITLE = 100;

/** Quando a rotina vale. Os dias são os da semana, com 0 = domingo. */
export const ROUTINE_DAYS = {
  all: { label: "Todos os dias", weekdays: null },
  weekdays: { label: "De segunda a sexta", weekdays: [1, 2, 3, 4, 5] },
  weekend: { label: "Sábado e domingo", weekdays: [0, 6] },
} as const;
export type RoutineDays = keyof typeof ROUTINE_DAYS;
export const ROUTINE_DAY_KEYS = Object.keys(ROUTINE_DAYS) as RoutineDays[];

/** Ponto de partida para cada parte do dia; a pessoa troca, tira e acrescenta à vontade. */
export const ROUTINE_PRESETS: Record<DayPeriod, { name: string; lines: string[] }> = {
  morning: {
    name: "Rotina da manhã",
    lines: ["Arrumar a cama", "Beber um copo de água", "Tomar café da manhã", "Olhar a agenda do dia"],
  },
  afternoon: {
    name: "Rotina da tarde",
    lines: ["Fazer uma pausa para respirar", "Responder as mensagens pendentes"],
  },
  evening: {
    name: "Rotina da noite",
    lines: ["Arrumar as coisas de amanhã", "Olhar o que tem amanhã", "Desligar as telas", "Escovar os dentes"],
  },
};

/** Uma tarefa por linha; sem linhas vazias, marcadores nem repetidas. */
export function parseRoutineLines(text: string): string[] {
  const seen = new Set<string>();
  const titles: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const title = raw.trim().replace(/^[-*•]\s+/, "").slice(0, MAX_ROUTINE_TITLE).trim();
    if (!title || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    titles.push(title);
    if (titles.length === MAX_ROUTINE_TASKS) break;
  }
  return titles;
}
