import {
  describeTimer,
  formatClock,
  formatDistance,
  formatLoad,
  formatSeconds,
  setTypeLabel,
  timerSummary,
  workoutTotals,
  type DoneSet,
  type SavedWorkout,
  type TimerRecord,
} from "@aurevo/core";

/** "1 h 20 min", "45 min". */
export function duration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest === 0 ? `${Math.floor(minutes / 60)} h` : `${Math.floor(minutes / 60)} h ${rest} min`;
}

export const setsText = (n: number) => (n === 0 ? "sem séries" : `${n} ${n === 1 ? "série" : "séries"}`);

const setText = (set: DoneSet) => {
  const amount = [
    set.reps !== undefined ? `${set.reps} rep.` : formatSeconds(set.seconds!),
    ...(set.load_g ? [formatLoad(set.load_g)] : []),
  ].join(" com ");
  const type = setTypeLabel(set);
  // O tipo vem na frente, e a série de trabalho (o comum) fica como sempre foi.
  return type ? `${type}: ${amount}` : amount;
};

export const setsList = (sets: DoneSet[]) => (sets.length === 0 ? "sem séries registradas" : sets.map(setText).join(", "));

/** A linha de resumo de um treino feito. */
export function workoutSummary(workout: SavedWorkout) {
  if (workout.timer) return timerSummary(workout.timer, workout.seconds);
  const totals = workoutTotals(workout);
  return [
    formatClock(workout.seconds),
    setsText(totals.sets),
    ...(totals.volumeGrams > 0 ? [`volume ${formatLoad(totals.volumeGrams)}`] : []),
  ].join(" · ");
}

/** O que um treino por tempo tinha e o que foi feito. */
function timerFacts({ config, result }: TimerRecord, seconds: number): [string, string | false | undefined][] {
  return [
    ["Modelo", describeTimer(config)],
    ["O que fazer", "note" in config && config.note],
    ["Resultado", timerSummary({ config, result }, seconds)],
    ["Tempo em esforço", formatClock(result.work_s)],
    ["Distância", result.distance_m !== undefined && formatDistance(result.distance_m)],
    ["Cada tiro", result.splits?.map(formatClock).join(", ")],
    ["Até o fim", result.completed ? "Sim" : "Não, foi encerrado antes"],
  ];
}

/** Os detalhes de um treino feito, em rótulo e valor. */
export const workoutFacts = (workout: SavedWorkout): [string, string | false | undefined][] =>
  workout.timer
    ? timerFacts(workout.timer, workout.seconds)
    : workout.exercises.map((exercise) => [exercise.name, setsList(exercise.sets)]);
