/**
 * Treinar: o treino em andamento fica no aparelho; só o terminado vai para o servidor. Os tempos
 * são calculados pelo relógio, então continuam certos com a tela apagada ou o app fechado.
 */
import { z } from "zod";
import { MUSCLES, SHEET_LIMITS, type Muscle, type SheetEntry } from "./workout";
import { timerRecordSchema } from "./workout-timer";

export const MAX_WORKOUT_SECONDS = 86_400;
export const FREE_WORKOUT = "Treino livre";

const muscle = z.enum(Object.keys(MUSCLES) as [Muscle, ...Muscle[]]);

/** O tipo de cada série. Sem tipo, vale "de trabalho" (os treinos antigos não têm). */
export const SET_TYPES = {
  work: "De trabalho",
  warmup: "Aquecimento",
  prep: "Preparatória",
  drop: "Drop set",
  biset: "Bi-set",
  triset: "Tri-set",
  restpause: "Rest-pause",
  failure: "Até a falha",
} as const;
export type SetType = keyof typeof SET_TYPES;
export const SET_TYPE_KEYS = Object.keys(SET_TYPES) as [SetType, ...SetType[]];

/** Uma frase curta de como a série é feita, para a pessoa escolher o tipo certo. */
export const SET_TYPE_HINTS: Record<SetType, string> = {
  work: "A série principal do exercício, na carga e nas repetições da meta.",
  warmup: "Leve, para aquecer o músculo e a articulação. Não entra no volume.",
  prep: "Carga intermediária, para chegar às séries de trabalho. Não entra no volume.",
  drop: "Sem descansar, baixe a carga e continue até cansar de novo.",
  biset: "Dois exercícios seguidos, quase sem descanso entre eles.",
  triset: "Três exercícios seguidos, quase sem descanso entre eles.",
  restpause: "Vá até cansar, descanse alguns segundos e faça mais repetições com a mesma carga.",
  failure: "Repetições até não conseguir mais com boa execução.",
};

/** Aquecimento e preparatória não contam no volume nem nos recordes. */
export const countsForVolume = (set: { type?: SetType }) => set.type !== "warmup" && set.type !== "prep";

/** O nome do tipo, ou nada quando é de trabalho (o comum, que não precisa aparecer). */
export const setTypeLabel = (set: { type?: SetType }) =>
  set.type && set.type !== "work" ? SET_TYPES[set.type] : null;

const amountShape = {
  type: z.enum(SET_TYPE_KEYS).optional(),
  reps: z.number().int().min(1).max(SHEET_LIMITS.reps).optional(),
  seconds: z.number().int().min(1).max(SHEET_LIMITS.seconds).optional(),
  load_g: z.number().int().min(0).max(SHEET_LIMITS.loadGrams).optional(),
};

const doneSet = z
  .strictObject(amountShape)
  .refine((set) => (set.reps === undefined) !== (set.seconds === undefined), "repetições ou tempo");
export type DoneSet = z.infer<typeof doneSet>;

const loggedExercise = z.strictObject({
  id: z.guid(),
  exercise: z.string().min(1).max(60),
  name: z.string().trim().min(1).max(SHEET_LIMITS.name),
  muscle,
  rest_s: z.number().int().min(0).max(SHEET_LIMITS.restSeconds),
  /** Pode estar vazia: o treino é guardado mesmo sem séries marcadas (RN-199). */
  sets: z.array(doneSet).max(SHEET_LIMITS.sets),
});
export type LoggedExercise = z.infer<typeof loggedExercise>;

/**
 * A lista de exercícios de um treino de séries já terminado, ao editá-lo (RN-215): de 1 a 40
 * exercícios, cada um com até 20 séries (ou nenhuma). A mesma regra está no banco.
 */
export const loggedExercisesSchema = z
  .array(loggedExercise)
  .min(1)
  .max(SHEET_LIMITS.entries)
  .refine((list) => new Set(list.map((e) => e.id)).size === list.length, "exercício repetido");

/**
 * Um treino terminado: as séries marcadas como feitas ou o resultado de um treino por tempo.
 * A mesma regra está no banco.
 */
export const workoutLogSchema = z
  .strictObject({
    /** A ficha usada; null num treino livre. */
    planId: z.guid().nullable(),
    name: z.string().trim().min(1).max(SHEET_LIMITS.name),
    startedAt: z.iso.datetime({ offset: true }),
    finishedAt: z.iso.datetime({ offset: true }),
    /** Tempo de treino, sem as pausas. */
    seconds: z.number().int().min(0).max(MAX_WORKOUT_SECONDS),
    exercises: z
      .array(loggedExercise)
      .max(SHEET_LIMITS.entries)
      .refine((list) => new Set(list.map((e) => e.id)).size === list.length, "exercício repetido"),
    /** Presente num treino por tempo, que não tem exercícios. */
    timer: timerRecordSchema.optional(),
  })
  .refine((log) => (log.exercises.length > 0) !== Boolean(log.timer), "séries ou tempo, um dos dois")
  .refine((log) => Date.parse(log.finishedAt) >= Date.parse(log.startedAt), "termina antes de começar");
export type WorkoutLog = z.infer<typeof workoutLogSchema>;
export type SavedWorkout = WorkoutLog & { id: string };

/** O que foi feito da última vez em cada exercício. */
export type LastSets = Record<string, DoneSet[]>;

/** Recebe os treinos do mais novo para o mais antigo. */
export function lastSets(workouts: readonly Pick<WorkoutLog, "exercises">[]): LastSets {
  const last: LastSets = {};
  for (const workout of workouts) {
    const here: LastSets = {};
    for (const { exercise, sets } of workout.exercises) {
      // O mesmo exercício duas vezes no treino: as séries se somam, em ordem. Aquecimento e
      // preparatória não indicam a carga da próxima vez.
      const main = sets.filter(countsForVolume);
      here[exercise] = [...(here[exercise] ?? []), ...(main.length > 0 ? main : sets)];
    }
    for (const [exercise, sets] of Object.entries(here)) last[exercise] ??= sets;
  }
  return last;
}

// ---------- Em andamento ----------

export interface ActiveSet {
  /** Identifica a linha na tela, mesmo quando outra é tirada. */
  key: string;
  type?: SetType;
  reps?: number;
  seconds?: number;
  load_g?: number;
  done: boolean;
}

export interface ActiveExercise {
  id: string;
  exercise: string;
  name: string;
  muscle: Muscle;
  rest_s: number;
  sets: ActiveSet[];
}

export interface ActiveWorkout {
  id: string;
  planId: string | null;
  name: string;
  startedAt: string;
  /** Quanto já se passou em pausas encerradas. */
  pausedMs: number;
  /** Quando a pausa atual começou. */
  pausedAt: string | null;
  /** O descanso correndo. Com o treino em pausa, ele para junto. */
  rest: { endsAt: string; seconds: number } | null;
  exercises: ActiveExercise[];
}

export type NewId = () => string;

const iso = (ms: number) => new Date(ms).toISOString();

/**
 * Um exercício pronto para treinar: as repetições ou o tempo vêm da ficha, e a carga, da última
 * vez (série por série; nas séries a mais, a última carga usada).
 */
export function activeExercise(entry: SheetEntry, last: LastSets, newId: NewId): ActiveExercise {
  const before = last[entry.exercise];
  return {
    id: entry.id,
    exercise: entry.exercise,
    name: entry.name,
    muscle: entry.muscle,
    rest_s: entry.rest_s,
    sets: Array.from({ length: entry.sets }, (_, i) => {
      const previous = before?.[i] ?? before?.at(-1);
      const load = before ? previous?.load_g : entry.load_g;
      return {
        key: newId(),
        ...(entry.reps !== undefined ? { reps: entry.reps } : { seconds: entry.seconds }),
        ...(load !== undefined ? { load_g: load } : {}),
        done: false,
      };
    }),
  };
}

export function startWorkout(
  plan: { id: string; name: string; entries: SheetEntry[] } | null,
  last: LastSets,
  now: number,
  newId: NewId,
): ActiveWorkout {
  return {
    id: newId(),
    planId: plan?.id ?? null,
    name: plan?.name ?? FREE_WORKOUT,
    startedAt: iso(now),
    pausedMs: 0,
    pausedAt: null,
    rest: null,
    exercises: (plan?.entries ?? []).map((entry) => activeExercise(entry, last, newId)),
  };
}

/** O relógio do treino: parado durante a pausa. */
const clock = (workout: ActiveWorkout, now: number) =>
  workout.pausedAt ? Date.parse(workout.pausedAt) : now;

export function elapsedSeconds(workout: ActiveWorkout, now: number): number {
  const ms = clock(workout, now) - Date.parse(workout.startedAt) - workout.pausedMs;
  return Math.max(0, Math.min(MAX_WORKOUT_SECONDS, Math.floor(ms / 1000)));
}

/** Segundos que faltam do descanso; zero quando acabou; null sem descanso. */
export function restLeft(workout: ActiveWorkout, now: number): number | null {
  if (!workout.rest) return null;
  const left = Math.ceil((Date.parse(workout.rest.endsAt) - clock(workout, now)) / 1000);
  // A hora da tela pode estar um instante atrás do toque: nunca mostrar mais que o marcado.
  return Math.max(0, Math.min(workout.rest.seconds, left));
}

export type WorkoutAction =
  | { type: "pause" }
  | { type: "resume" }
  /** Marca ou desmarca uma série. Marcar começa o descanso do exercício. */
  | { type: "mark"; exercise: string; set: string; done: boolean }
  /**
   * Muda o que foi feito. Na carga, as séries seguintes, ainda não feitas e iguais, mudam junto.
   * Repetições e tempo valem só para a série: o que se fez numa não muda a meta das outras.
   */
  | { type: "value"; exercise: string; set: string; field: "reps" | "seconds" | "load_g"; value: number | undefined }
  | { type: "addSet"; exercise: string; key: string }
  /** Muda o tipo da série (aquecimento, drop set...). */
  | { type: "setType"; exercise: string; set: string; value: SetType }
  | { type: "removeSet"; exercise: string; set: string }
  | { type: "addExercise"; value: ActiveExercise }
  | { type: "removeExercise"; exercise: string }
  /** Soma ou tira segundos do descanso. */
  | { type: "adjustRest"; by: number }
  | { type: "skipRest" };

function inExercise(
  workout: ActiveWorkout,
  id: string,
  change: (sets: ActiveSet[]) => ActiveSet[],
): ActiveWorkout {
  return {
    ...workout,
    exercises: workout.exercises.map((e) => (e.id === id ? { ...e, sets: change(e.sets) } : e)),
  };
}

export function reduceWorkout(workout: ActiveWorkout, action: WorkoutAction, now: number): ActiveWorkout {
  switch (action.type) {
    case "pause":
      return workout.pausedAt ? workout : { ...workout, pausedAt: iso(now) };
    case "resume": {
      if (!workout.pausedAt) return workout;
      const paused = Math.max(0, now - Date.parse(workout.pausedAt));
      return {
        ...workout,
        pausedAt: null,
        pausedMs: workout.pausedMs + paused,
        rest: workout.rest && {
          ...workout.rest,
          endsAt: iso(Date.parse(workout.rest.endsAt) + paused),
        },
      };
    }
    case "mark": {
      const exercise = workout.exercises.find((e) => e.id === action.exercise);
      const set = exercise?.sets.find((s) => s.key === action.set);
      if (!exercise || !set || set.done === action.done) return workout;
      const marked = inExercise(workout, exercise.id, (sets) =>
        sets.map((s) => (s.key === set.key ? { ...s, done: action.done } : s)),
      );
      if (!action.done) return { ...marked, rest: null };
      // Depois da última série do treino, não há do que descansar.
      const pending = marked.exercises.some((e) => e.sets.some((s) => !s.done));
      return {
        ...marked,
        rest:
          pending && exercise.rest_s > 0
            ? { endsAt: iso(clock(workout, now) + exercise.rest_s * 1000), seconds: exercise.rest_s }
            : null,
      };
    }
    case "value":
      return inExercise(workout, action.exercise, (sets) => {
        const at = sets.findIndex((s) => s.key === action.set);
        if (at < 0) return sets;
        const before = sets[at]![action.field];
        return sets.map((s, i) => {
          const follows =
            action.field === "load_g" && i > at && !s.done && s.load_g === before;
          if (i !== at && !follows) return s;
          const next: ActiveSet = { ...s, [action.field]: action.value };
          if (action.value === undefined) delete next[action.field];
          return next;
        });
      });
    case "addSet":
      return inExercise(workout, action.exercise, (sets) => {
        if (sets.length >= SHEET_LIMITS.sets || sets.some((s) => s.key === action.key)) return sets;
        const { type, ...rest } = sets.at(-1) ?? { reps: 10 };
        // A nova série repete a anterior; depois do aquecimento, ela é de trabalho.
        const keep = type && countsForVolume({ type }) ? { type } : {};
        return [...sets, { ...rest, ...keep, key: action.key, done: false }];
      });
    case "setType":
      return inExercise(workout, action.exercise, (sets) =>
        sets.map((s) => (s.key === action.set ? { ...s, type: action.value } : s)),
      );
    case "removeSet":
      return inExercise(workout, action.exercise, (sets) =>
        sets.length <= 1 ? sets : sets.filter((s) => s.key !== action.set),
      );
    case "addExercise":
      if (
        workout.exercises.length >= SHEET_LIMITS.entries ||
        workout.exercises.some((e) => e.id === action.value.id)
      ) {
        return workout;
      }
      return { ...workout, exercises: [...workout.exercises, action.value] };
    case "removeExercise":
      return { ...workout, exercises: workout.exercises.filter((e) => e.id !== action.exercise) };
    case "adjustRest": {
      const left = restLeft(workout, now);
      if (!workout.rest || left === null) return workout;
      const next = Math.min(SHEET_LIMITS.restSeconds, left + action.by);
      if (next <= 0) return { ...workout, rest: null };
      return {
        ...workout,
        rest: {
          endsAt: iso(clock(workout, now) + next * 1000),
          seconds: Math.max(workout.rest.seconds, next),
        },
      };
    }
    case "skipRest":
      return { ...workout, rest: null };
  }
}

export const doneCount = (workout: Pick<ActiveWorkout, "exercises">) =>
  workout.exercises.reduce((sum, e) => sum + e.sets.filter((s) => s.done).length, 0);

/**
 * O registro do treino: as séries marcadas como feitas e, de cada exercício, só o que foi feito.
 * Uma série sem repetições nem tempo (campo apagado) fica de fora. Nenhum treino se perde por
 * falta de dados (RN-199): se nenhuma série foi marcada, o treino é guardado mesmo assim, com a
 * data, a duração e os exercícios, sem séries. null só quando o treino não tem nem exercício.
 */
export function finishWorkout(workout: ActiveWorkout, now: number): SavedWorkout | null {
  const withSets = workout.exercises.flatMap(({ sets, ...exercise }) => {
    const done = sets
      .filter((s) => s.done && (s.reps !== undefined || s.seconds !== undefined))
      .map(({ reps, seconds, load_g, type }) => ({
        ...(reps !== undefined ? { reps } : { seconds }),
        ...(load_g !== undefined ? { load_g } : {}),
        type: type ?? "work",
      }));
    return done.length > 0 ? [{ ...exercise, sets: done }] : [];
  });
  // Sem nenhuma série feita, os exercícios do treino entram sem séries.
  const exercises =
    withSets.length > 0
      ? withSets
      : workout.exercises.map(({ sets: _sets, ...exercise }) => ({ ...exercise, sets: [] }));
  if (exercises.length === 0) return null;
  const started = Date.parse(workout.startedAt);
  return {
    id: workout.id,
    planId: workout.planId,
    name: workout.name,
    startedAt: workout.startedAt,
    // Um relógio atrasado no aparelho não pode gerar um treino que termina antes de começar.
    finishedAt: iso(Math.max(started, now)),
    seconds: elapsedSeconds(workout, now),
    exercises,
  };
}

/** Séries feitas e volume (repetições vezes carga, em gramas). */
export function workoutTotals(workout: Pick<WorkoutLog, "exercises">) {
  let sets = 0;
  let volumeGrams = 0;
  for (const exercise of workout.exercises) {
    for (const set of exercise.sets) {
      sets += 1;
      if (countsForVolume(set)) volumeGrams += (set.reps ?? 0) * (set.load_g ?? 0);
    }
  }
  return { sets, volumeGrams };
}

/** "07:05" ou "1:02:09". */
export function formatClock(total: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}
