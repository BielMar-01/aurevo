/** Programas de treino (RN-163): fichas por dia da semana durante algumas semanas, com carga que sobe. */
export const MAX_PROGRAM_WEEKS = 12;
export const MAX_PROGRESS_PCT = 10;

export interface Program {
  id: string;
  name: string;
  weeks: number;
  startDay: string;
  /** Dia da semana (0 = domingo) -> id da ficha. Sem a chave, é descanso. */
  slots: Partial<Record<number, string>>;
  progressPct: number;
}

const DAY_MS = 86_400_000;
const at = (day: string) => Date.parse(`${day}T12:00:00Z`);
const shift = (day: string, days: number) => new Date(at(day) + days * DAY_MS).toISOString().slice(0, 10);
export const programWeekday = (day: string) => new Date(at(day)).getUTCDay();

/** Último dia do programa (inclusive). */
export const programEnd = (program: Program) => shift(program.startDay, program.weeks * 7 - 1);

export type ProgramState =
  | { state: "before"; daysToStart: number }
  | { state: "running"; week: number; weeks: number }
  | { state: "done"; weeks: number };

export function programState(program: Program, today: string): ProgramState {
  const index = Math.round((at(today) - at(program.startDay)) / DAY_MS);
  if (index < 0) return { state: "before", daysToStart: -index };
  if (index >= program.weeks * 7) return { state: "done", weeks: program.weeks };
  return { state: "running", week: Math.floor(index / 7) + 1, weeks: program.weeks };
}

/** Aumento sugerido sobre a carga da semana 1: 0% na primeira, `progressPct` a mais a cada semana. */
export const weekLoadPct = (program: Program, week: number) => Math.max(0, week - 1) * program.progressPct;

/** A ficha do dia, ou null se for descanso ou fora do programa. */
export function planForDay(program: Program, day: string): string | null {
  const state = programState(program, day);
  return state.state === "running" ? (program.slots[programWeekday(day)] ?? null) : null;
}

export interface Session {
  day: string;
  planId: string;
  week: number;
}

/** Todas as sessões previstas entre dois dias (inclusive), dentro do programa. */
export function sessionsBetween(program: Program, from: string, to: string): Session[] {
  const out: Session[] = [];
  const end = programEnd(program);
  for (let day = from < program.startDay ? program.startDay : from; day <= to && day <= end; day = shift(day, 1)) {
    const planId = program.slots[programWeekday(day)];
    if (!planId) continue;
    out.push({ day, planId, week: Math.floor(Math.round((at(day) - at(program.startDay)) / DAY_MS) / 7) + 1 });
  }
  return out;
}

/** Quantas sessões previstas até hoje foram feitas (treino da mesma ficha no mesmo dia). */
export function programAdherence(program: Program, logs: ReadonlyArray<{ day: string; planId: string | null }>, today: string) {
  const planned = sessionsBetween(program, program.startDay, today);
  const done = planned.filter((s) => logs.some((l) => l.day === s.day && l.planId === s.planId)).length;
  return { planned: planned.length, done };
}

/** Lê os selects do formulário (um por dia da semana) e ignora o que está vazio. */
export function parseSlots(values: Record<number, string | null | undefined>): Partial<Record<number, string>> {
  const slots: Partial<Record<number, string>> = {};
  for (let day = 0; day <= 6; day++) {
    const id = values[day]?.trim();
    if (id) slots[day] = id;
  }
  return slots;
}
