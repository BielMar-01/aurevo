/**
 * Editar um treino já terminado (RN-215). Só funções puras e sem alterar o que recebem: a tela mostra
 * a lista, a pessoa muda uma série por vez, e no fim a lista inteira vai no lugar da anterior.
 */
import { CATALOG, SHEET_LIMITS } from "./workout";
import {
  loggedExercisesSchema,
  type DoneSet,
  type LoggedExercise,
  type SetType,
} from "./workout-session";

/** Um exercício se conta por tempo (prancha) ou por repetições. Sem séries, vale o que o catálogo diz. */
export const isTimedExercise = (exercise: LoggedExercise): boolean =>
  exercise.sets.length > 0
    ? exercise.sets[0]!.seconds !== undefined
    : CATALOG.find((entry) => entry.id === exercise.exercise)?.timed === true;

/** Quantas repetições ou segundos uma série nova começa tendo, quando não há outra para copiar. */
export const DEFAULT_REPS = 10;
export const DEFAULT_SECONDS = 30;

/**
 * Acrescenta uma série: a cópia da última (tipo, repetições ou tempo e carga), ou uma série comum
 * quando o exercício ainda não tem nenhuma. No limite de séries, nada muda.
 */
export function addSet(exercise: LoggedExercise): LoggedExercise {
  if (exercise.sets.length >= SHEET_LIMITS.sets) return exercise;
  const last = exercise.sets.at(-1);
  const next: DoneSet = last
    ? { ...last }
    : { ...(isTimedExercise(exercise) ? { seconds: DEFAULT_SECONDS } : { reps: DEFAULT_REPS }), type: "work" };
  return { ...exercise, sets: [...exercise.sets, next] };
}

export function removeSet(exercise: LoggedExercise, index: number): LoggedExercise {
  if (index < 0 || index >= exercise.sets.length) return exercise;
  return { ...exercise, sets: exercise.sets.filter((_, i) => i !== index) };
}

/** Muda um campo de uma série. `undefined` tira o campo (a carga é opcional). */
export function changeSet(
  exercise: LoggedExercise,
  index: number,
  patch: { type?: SetType; reps?: number; seconds?: number; load_g?: number | undefined },
): LoggedExercise {
  if (index < 0 || index >= exercise.sets.length) return exercise;
  const sets = exercise.sets.map((set, i) => {
    if (i !== index) return set;
    const merged: DoneSet = { ...set, ...patch };
    // Repetições ou tempo, um dos dois: quem foi mudado vence.
    if (patch.reps !== undefined) delete merged.seconds;
    if (patch.seconds !== undefined) delete merged.reps;
    if ("load_g" in patch && patch.load_g === undefined) delete merged.load_g;
    return merged;
  });
  return { ...exercise, sets };
}

/** Tira um exercício, mas o treino sempre fica com pelo menos um. */
export function removeExercise(list: readonly LoggedExercise[], id: string): LoggedExercise[] {
  if (list.length <= 1) return [...list];
  return list.filter((exercise) => exercise.id !== id);
}

/** O que mudou em relação ao treino guardado? Sem mudança, não há o que salvar. */
export const sameExercises = (a: readonly LoggedExercise[], b: readonly LoggedExercise[]): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/** Uma mensagem para a pessoa quando a lista não pode ser guardada; null quando está certa. */
export function validateEdit(list: readonly LoggedExercise[]): string | null {
  if (list.length === 0) return "O treino precisa ter pelo menos um exercício.";
  const result = loggedExercisesSchema.safeParse(list);
  if (result.success) return null;
  const issue = result.error.issues[0];
  const where = typeof issue?.path[0] === "number" ? ` (exercício ${(issue.path[0] as number) + 1})` : "";
  return `Confira as séries${where}: cada uma precisa de repetições ou tempo, e a carga não pode passar do limite.`;
}

/** "22,5" em quilos vira gramas. Vazio: sem carga (undefined). Texto que não é número ou passa do limite: null. */
export function parseKg(text: string): number | undefined | null {
  const typed = text.trim().replace(",", ".");
  if (typed === "") return undefined;
  if (!/^\d+(\.\d{1,3})?$/.test(typed)) return null;
  const grams = Math.round(Number(typed) * 1000);
  return grams >= 0 && grams <= SHEET_LIMITS.loadGrams ? grams : null;
}

/** Gramas para o campo de quilos: 22500 vira "22,5". */
export const kgText = (grams: number | undefined): string =>
  grams === undefined ? "" : String(grams / 1000).replace(".", ",");

/**
 * Põe a quantidade da série: repetições ou tempo, conforme o exercício. `undefined` deixa o campo
 * em branco (a pessoa apagou para digitar outro número); a lista só pode ser guardada depois que
 * toda série tiver uma quantidade (validateEdit).
 */
export function setAmount(exercise: LoggedExercise, index: number, amount: number | undefined): LoggedExercise {
  if (index < 0 || index >= exercise.sets.length) return exercise;
  const timed = isTimedExercise(exercise);
  const sets = exercise.sets.map((set, i) => {
    if (i !== index) return set;
    const { reps: _reps, seconds: _seconds, ...rest } = set;
    return amount === undefined ? rest : timed ? { ...rest, seconds: amount } : { ...rest, reps: amount };
  });
  return { ...exercise, sets };
}

/** A quantidade da série como texto de campo: "10", ou "" quando está em branco. */
export const amountText = (set: DoneSet): string => String(set.reps ?? set.seconds ?? "");
