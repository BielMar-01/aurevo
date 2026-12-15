/**
 * Repetir um treino já feito e sugerir a carga da próxima vez (RN-204 e RN-205). Só cálculo: a tela
 * mostra e a pessoa decide.
 */
import { countsForVolume, startWorkout, type ActiveExercise, type ActiveWorkout, type DoneSet, type NewId, type SavedWorkout } from "./workout-session";

/** Quantas séries um exercício guardado sem séries (RN-199) ganha ao ser repetido. */
export const EMPTY_REPEAT_SETS = 3;

/**
 * Um treino novo com os mesmos exercícios de um treino guardado: cada série volta com as repetições
 * (ou o tempo), a carga e o tipo do que foi feito, mas desmarcada. Um treino por tempo não se repete.
 */
export function repeatWorkout(saved: SavedWorkout, now: number, newId: NewId): ActiveWorkout | null {
  if (saved.timer || saved.exercises.length === 0) return null;
  const base = startWorkout(null, {}, now, newId);
  const exercises: ActiveExercise[] = saved.exercises.map((exercise) => ({
    id: newId(),
    exercise: exercise.exercise,
    name: exercise.name,
    muscle: exercise.muscle,
    rest_s: exercise.rest_s,
    sets:
      exercise.sets.length > 0
        ? exercise.sets.map((set) => ({
            key: newId(),
            ...(set.type && set.type !== "work" ? { type: set.type } : {}),
            ...(set.reps !== undefined ? { reps: set.reps } : { seconds: set.seconds }),
            ...(set.load_g !== undefined ? { load_g: set.load_g } : {}),
            done: false,
          }))
        : Array.from({ length: EMPTY_REPEAT_SETS }, () => ({ key: newId(), done: false })),
  }));
  return { ...base, planId: saved.planId, name: saved.name, exercises };
}

export interface LoadSuggestion {
  /** A maior carga da última vez, em gramas. */
  fromG: number;
  /** A carga sugerida, em gramas. */
  toG: number;
  /** Quantas séries foram feitas com a maior carga. */
  sets: number;
}

/** O degrau da carga: 1 kg até 40 kg; acima disso, 2,5 kg. */
export const loadStep = (grams: number) => (grams < 40_000 ? 1_000 : 2_500);

/**
 * Progressão simples: se na última vez todas as séries de trabalho com a maior carga chegaram às
 * repetições da ficha, sugere subir um degrau. Sem carga, sem repetições-alvo (exercício por tempo)
 * ou com alguma série abaixo da meta, não sugere nada (manter a carga). Aquecimento e preparatória
 * não contam.
 */
export function loadSuggestion(lastSets: readonly DoneSet[] | undefined, targetReps: number | undefined): LoadSuggestion | null {
  if (!lastSets || targetReps === undefined) return null;
  const work = lastSets.filter((set) => countsForVolume(set) && set.reps !== undefined && (set.load_g ?? 0) > 0);
  if (work.length === 0) return null;
  const top = Math.max(...work.map((set) => set.load_g!));
  const atTop = work.filter((set) => set.load_g === top);
  if (!atTop.every((set) => set.reps! >= targetReps)) return null;
  return { fromG: top, toG: top + loadStep(top), sets: atTop.length };
}
