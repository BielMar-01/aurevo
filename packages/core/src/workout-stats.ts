/** Evolução: o que os treinos feitos mostram. Tudo calculado a partir do registro. */
import { todayInSaoPaulo } from "./day";
import type { Muscle } from "./workout";
import { countsForVolume, workoutTotals, type DoneSet, type SavedWorkout } from "./workout-session";
import { formatDistance, formatPace } from "./workout-timer";

/** O dia do treino no horário de Brasília. */
export const workoutDay = (workout: Pick<SavedWorkout, "startedAt">) =>
  todayInSaoPaulo(new Date(workout.startedAt));

const shift = (day: string, days: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** A segunda-feira da semana do dia. */
export function mondayOf(day: string): string {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return shift(day, -((weekday + 6) % 7));
}

export interface WeekStats {
  /** A segunda-feira. */
  start: string;
  count: number;
  seconds: number;
  volumeGrams: number;
}

/** As últimas semanas, da mais antiga para a atual, incluindo as sem treino. */
export function weeklyStats(workouts: readonly SavedWorkout[], today: string, weeks = 12): WeekStats[] {
  const current = mondayOf(today);
  const stats = Array.from({ length: weeks }, (_, i) => ({
    start: shift(current, (i - weeks + 1) * 7),
    count: 0,
    seconds: 0,
    volumeGrams: 0,
  }));
  const byStart = new Map(stats.map((week) => [week.start, week]));
  for (const workout of workouts) {
    const week = byStart.get(mondayOf(workoutDay(workout)));
    if (!week) continue;
    week.count += 1;
    week.seconds += workout.seconds;
    week.volumeGrams += workoutTotals(workout).volumeGrams;
  }
  return stats;
}

export interface ExerciseSession {
  startedAt: string;
  day: string;
  sets: DoneSet[];
  /** A maior carga do dia; zero quando foi sem carga. */
  maxLoad: number;
  maxReps: number;
  maxSeconds: number;
  volumeGrams: number;
}

export interface ExerciseProgress {
  exercise: string;
  /** O nome usado no treino mais recente. */
  name: string;
  muscle: Muscle;
  /** Do mais antigo para o mais recente. */
  sessions: ExerciseSession[];
}

const most = (sets: DoneSet[], pick: (set: DoneSet) => number | undefined) =>
  sets.reduce((max, set) => Math.max(max, pick(set) ?? 0), 0);

/** O histórico de cada exercício, com o treinado mais recentemente primeiro. */
export function exerciseProgress(workouts: readonly SavedWorkout[]): ExerciseProgress[] {
  const found = new Map<string, ExerciseProgress>();
  const ordered = [...workouts].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  for (const workout of ordered) {
    const here = new Map<string, { name: string; muscle: Muscle; sets: DoneSet[] }>();
    for (const { exercise, name, muscle, sets } of workout.exercises) {
      const known = here.get(exercise);
      // O mesmo exercício duas vezes no treino conta como uma sessão.
      here.set(exercise, { name, muscle, sets: [...(known?.sets ?? []), ...sets] });
    }
    for (const [exercise, { name, muscle, sets }] of here) {
      // Um exercício guardado sem séries fica no histórico do treino, mas não tem o que evoluir.
      if (sets.length === 0) continue;
      const progress = found.get(exercise) ?? { exercise, name, muscle, sessions: [] };
      progress.name = name;
      progress.muscle = muscle;
      progress.sessions.push({
        startedAt: workout.startedAt,
        day: workoutDay(workout),
        sets,
        // Aquecimento e preparatória aparecem no histórico, mas não valem como recorde.
        maxLoad: most(sets.filter(countsForVolume), (s) => s.load_g),
        maxReps: most(sets.filter(countsForVolume), (s) => s.reps),
        maxSeconds: most(sets.filter(countsForVolume), (s) => s.seconds),
        volumeGrams: sets
          .filter(countsForVolume)
          .reduce((sum, s) => sum + (s.reps ?? 0) * (s.load_g ?? 0), 0),
      });
      found.set(exercise, progress);
    }
  }
  const last = (p: ExerciseProgress) => Date.parse(p.sessions.at(-1)!.startedAt);
  return [...found.values()].sort((a, b) => last(b) - last(a) || a.name.localeCompare(b.name, "pt-BR"));
}

/** Qual medida acompanha o exercício: carga, se já houve; senão repetições ou tempo. */
export type Measure = "load" | "reps" | "seconds";

export function measureOf(progress: ExerciseProgress): Measure {
  if (progress.sessions.some((s) => s.maxLoad > 0)) return "load";
  return progress.sessions.some((s) => s.maxReps > 0) ? "reps" : "seconds";
}

export const valueOf = (session: ExerciseSession, measure: Measure) =>
  measure === "load" ? session.maxLoad : measure === "reps" ? session.maxReps : session.maxSeconds;

export interface Best {
  value: number;
  day: string;
  /** Com a carga: as repetições feitas nela. */
  reps?: number;
}

/** O recorde do exercício. No empate, vale o dia em que foi alcançado primeiro. */
export function bestOf(progress: ExerciseProgress): Best {
  const measure = measureOf(progress);
  let best: Best = { value: 0, day: progress.sessions[0]!.day };
  for (const session of progress.sessions) {
    const value = valueOf(session, measure);
    if (value > best.value) {
      const reps =
        measure === "load"
          ? most(session.sets.filter((s) => s.load_g === value), (s) => s.reps)
          : 0;
      best = { value, day: session.day, ...(reps > 0 ? { reps } : {}) };
    }
  }
  return best;
}

export interface TimeRecord {
  /** Agrupa o que dá para comparar. */
  key: string;
  label: string;
  value: string;
  day: string;
}

const clock = (total: number) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
};

/**
 * Recordes dos treinos por tempo. Só compara o que é comparável: o mesmo tiro, o mesmo AMRAP
 * (tempo e tarefa) e o mesmo Por tempo (tarefa anotada, feito até o fim).
 */
export function timeRecords(workouts: readonly SavedWorkout[]): TimeRecord[] {
  const best = new Map<string, TimeRecord & { score: number }>();
  /** score: quanto maior, melhor. */
  const offer = (key: string, score: number, label: string, value: string, day: string) => {
    const current = best.get(key);
    if (!current || score > current.score) best.set(key, { key, score, label, value, day });
  };
  const ordered = [...workouts].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  for (const workout of ordered) {
    if (!workout.timer) continue;
    const { config, result } = workout.timer;
    const day = workoutDay(workout);
    if (config.kind === "continuous" && result.distance_m) {
      offer("distance", result.distance_m, "Maior distância contínua", formatDistance(result.distance_m), day);
      // Ritmo de percurso curto não se compara.
      if (result.distance_m >= 1000 && result.work_s > 0) {
        offer(
          "pace",
          result.distance_m / result.work_s,
          "Melhor ritmo (1 km ou mais)",
          formatPace(result.work_s, result.distance_m),
          day,
        );
      }
    }
    if (config.kind === "sprints" && config.distance_m !== undefined) {
      const fastest = Math.min(...(result.splits ?? []).filter((s) => s > 0));
      if (Number.isFinite(fastest)) {
        offer(
          `sprint:${config.distance_m}`,
          -fastest,
          `Tiro de ${formatDistance(config.distance_m)}`,
          clock(fastest),
          day,
        );
      }
    }
    if (config.kind === "amrap" && result.rounds > 0 && result.completed) {
      const task = config.note?.toLocaleLowerCase("pt-BR") ?? "";
      offer(
        `amrap:${config.total_s}:${task}`,
        result.rounds,
        `AMRAP de ${clock(config.total_s)}${config.note ? `: ${config.note}` : ""}`,
        `${result.rounds} ${result.rounds === 1 ? "rodada" : "rodadas"}`,
        day,
      );
    }
    // Chegar ao limite não é terminar.
    const reachedCap = config.kind === "fortime" && config.cap_s !== undefined && workout.seconds >= config.cap_s;
    if (config.kind === "fortime" && config.note && result.completed && !reachedCap) {
      offer(
        `fortime:${config.note.toLocaleLowerCase("pt-BR")}`,
        -result.work_s,
        `Por tempo: ${config.note}`,
        clock(result.work_s),
        day,
      );
    }
  }
  return [...best.values()]
    .map(({ key, label, value, day }) => ({ key, label, value, day }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}
