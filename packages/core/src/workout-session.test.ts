import { describe, expect, it } from "vitest";
import { applyOperations, operationSchema, type TodayData } from "./sync";
import type { SheetEntry } from "./workout";
import {
  activeExercise,
  doneCount,
  elapsedSeconds,
  finishWorkout,
  formatClock,
  lastSets,
  reduceWorkout,
  restLeft,
  startWorkout,
  workoutLogSchema,
  workoutTotals,
  type ActiveWorkout,
  type SavedWorkout,
  type WorkoutAction,
} from "./workout-session";

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
let counter = 1000;
const newId = () => id(++counter);
const T0 = Date.parse("2026-12-01T10:00:00.000Z");
const at = (seconds: number) => T0 + seconds * 1000;

const entry = (n: number, more: Partial<SheetEntry> = {}): SheetEntry => ({
  id: id(n), exercise: "supino-reto", name: "Supino reto com barra", muscle: "chest",
  sets: 3, reps: 10, load_g: 20000, rest_s: 90, ...more,
});
const plan = { id: id(1), name: "Treino A", entries: [entry(2), entry(3, { exercise: "prancha", name: "Prancha", muscle: "core", sets: 1, reps: undefined, seconds: 45, load_g: undefined, rest_s: 0 })] };

const run = (workout: ActiveWorkout, ...steps: [number, WorkoutAction][]) =>
  steps.reduce((current, [seconds, action]) => reduceWorkout(current, action, at(seconds)), workout);
const setKey = (workout: ActiveWorkout, e: number, s: number) => workout.exercises[e]!.sets[s]!.key;
const mark = (workout: ActiveWorkout, e: number, s: number, done = true): WorkoutAction => ({
  type: "mark", exercise: workout.exercises[e]!.id, set: setKey(workout, e, s), done,
});

describe("começar um treino", () => {
  it("monta as séries da ficha, com a carga da ficha quando é a primeira vez", () => {
    const workout = startWorkout(plan, {}, T0, newId);
    expect(workout.name).toBe("Treino A");
    expect(workout.exercises[0]!.sets.map(({ reps, load_g, done }) => [reps, load_g, done])).toEqual([
      [10, 20000, false], [10, 20000, false], [10, 20000, false],
    ]);
    expect(workout.exercises[1]!.sets[0]).toMatchObject({ seconds: 45, done: false });
    expect(workout.exercises[1]!.sets[0]).not.toHaveProperty("load_g");
    expect(new Set(workout.exercises.flatMap((e) => e.sets.map((s) => s.key))).size).toBe(4);
  });

  it("traz a carga da última vez, série por série, e repete a última nas séries a mais", () => {
    const last = { "supino-reto": [{ reps: 8, load_g: 30000 }, { reps: 6, load_g: 32500 }] };
    const sets = activeExercise(entry(2), last, newId).sets;
    expect(sets.map((s) => s.load_g)).toEqual([30000, 32500, 32500]);
    // As repetições continuam sendo as da ficha.
    expect(sets.map((s) => s.reps)).toEqual([10, 10, 10]);
  });

  it("se da última vez foi sem carga, continua sem carga", () => {
    const sets = activeExercise(entry(2), { "supino-reto": [{ reps: 10 }] }, newId).sets;
    expect(sets.every((s) => s.load_g === undefined)).toBe(true);
  });

  it("o treino livre começa vazio", () => {
    expect(startWorkout(null, {}, T0, newId)).toMatchObject({ name: "Treino livre", planId: null, exercises: [] });
  });
});

describe("os tempos", () => {
  const workout = startWorkout(plan, {}, T0, newId);

  it("o treino conta pelo relógio e para na pausa", () => {
    expect(elapsedSeconds(workout, at(125))).toBe(125);
    const paused = run(workout, [60, { type: "pause" }], [70, { type: "pause" }]);
    expect(elapsedSeconds(paused, at(600))).toBe(60);
    const resumed = run(paused, [600, { type: "resume" }], [601, { type: "resume" }]);
    expect(elapsedSeconds(resumed, at(630))).toBe(90);
    expect(elapsedSeconds(workout, at(10 ** 7))).toBe(86400);
    expect(elapsedSeconds(workout, at(-50))).toBe(0);
  });

  it("marcar uma série começa o descanso; a pausa o segura", () => {
    const resting = run(workout, [10, mark(workout, 0, 0)]);
    expect(restLeft(resting, at(10))).toBe(90);
    expect(restLeft(resting, at(70))).toBe(30);
    expect(restLeft(resting, at(500))).toBe(0);
    const paused = run(resting, [40, { type: "pause" }]);
    expect(restLeft(paused, at(300))).toBe(60);
    expect(restLeft(run(paused, [300, { type: "resume" }]), at(320))).toBe(40);
  });

  it("com a hora da tela um instante atrasada, o descanso não mostra mais que o marcado", () => {
    const resting = run(workout, [10, mark(workout, 0, 0)]);
    expect(restLeft(resting, at(9.8))).toBe(90);
  });

  it("dá para somar, tirar e pular o descanso", () => {
    const resting = run(workout, [0, mark(workout, 0, 0)]);
    expect(restLeft(run(resting, [10, { type: "adjustRest", by: 15 }]), at(10))).toBe(95);
    expect(restLeft(run(resting, [10, { type: "adjustRest", by: -15 }]), at(10))).toBe(65);
    expect(restLeft(run(resting, [80, { type: "adjustRest", by: -15 }]), at(80))).toBeNull();
    expect(restLeft(run(resting, [10, { type: "adjustRest", by: 5000 }]), at(10))).toBe(900);
    expect(restLeft(run(resting, [10, { type: "skipRest" }]), at(10))).toBeNull();
    // Depois de acabar, dá para pedir mais um pouco.
    expect(restLeft(run(resting, [200, { type: "adjustRest", by: 15 }]), at(200))).toBe(15);
  });

  it("desmarcar tira o descanso; sem descanso na ficha ou na última série, nem começa", () => {
    const marked = run(workout, [0, mark(workout, 0, 0)]);
    expect(run(marked, [5, mark(workout, 0, 0, false)]).rest).toBeNull();
    expect(run(workout, [0, mark(workout, 1, 0)]).rest).toBeNull();
    const only = startWorkout({ ...plan, entries: [entry(2, { sets: 1 })] }, {}, T0, newId);
    expect(run(only, [0, mark(only, 0, 0)]).rest).toBeNull();
  });

  it("marcar de novo o que já está marcado não recomeça o descanso", () => {
    const marked = run(workout, [0, mark(workout, 0, 0)]);
    expect(run(marked, [50, mark(workout, 0, 0)])).toEqual(marked);
  });

  it("escreve o relógio", () => {
    expect([0, 65, 600, 3729].map(formatClock)).toEqual(["00:00", "01:05", "10:00", "1:02:09"]);
  });
});

describe("ajustar durante o treino", () => {
  const workout = startWorkout(plan, {}, T0, newId);
  const first = workout.exercises[0]!.id;
  const loads = (w: ActiveWorkout) => w.exercises[0]!.sets.map((s) => s.load_g);
  const load = (w: ActiveWorkout, s: number, value: number | undefined): WorkoutAction => ({
    type: "value", exercise: first, set: setKey(w, 0, s), field: "load_g", value,
  });

  it("a carga nova segue para as próximas séries que ainda eram iguais", () => {
    expect(loads(run(workout, [0, load(workout, 0, 25000)]))).toEqual([25000, 25000, 25000]);
    expect(loads(run(workout, [0, load(workout, 1, 25000)]))).toEqual([20000, 25000, 25000]);
  });

  it("não mexe nas feitas, nas anteriores nem nas que já eram diferentes", () => {
    const done = run(workout, [0, mark(workout, 0, 1)], [1, load(workout, 0, 25000)]);
    expect(loads(done)).toEqual([25000, 20000, 25000]);
    const different = run(workout, [0, load(workout, 2, 30000)], [1, load(workout, 0, 25000)]);
    expect(loads(different)).toEqual([25000, 25000, 30000]);
  });

  it("repetições mudam só na própria série", () => {
    const changed = run(workout, [0, { type: "value", exercise: first, set: setKey(workout, 0, 0), field: "reps", value: 12 }]);
    expect(changed.exercises[0]!.sets.map((s) => s.reps)).toEqual([12, 10, 10]);
  });

  it("apagar a carga tira o campo", () => {
    const empty = run(workout, [0, load(workout, 0, undefined)]);
    expect(empty.exercises[0]!.sets.every((s) => !("load_g" in s))).toBe(true);
  });

  it("acrescenta e tira séries e exercícios, dentro dos limites", () => {
    const more = run(workout, [0, { type: "addSet", exercise: first, key: id(900) }], [0, { type: "addSet", exercise: first, key: id(900) }]);
    expect(more.exercises[0]!.sets).toHaveLength(4);
    expect(more.exercises[0]!.sets[3]).toMatchObject({ reps: 10, load_g: 20000, done: false });
    const only = workout.exercises[1]!;
    expect(run(workout, [0, { type: "removeSet", exercise: only.id, set: only.sets[0]!.key }]).exercises[1]!.sets).toHaveLength(1);
    const extra = activeExercise(entry(50), {}, newId);
    const added = run(workout, [0, { type: "addExercise", value: extra }], [0, { type: "addExercise", value: extra }]);
    expect(added.exercises).toHaveLength(3);
    expect(run(added, [0, { type: "removeExercise", exercise: first }]).exercises).toHaveLength(2);
  });
});

describe("terminar", () => {
  const workout = startWorkout(plan, {}, T0, newId);

  it("guarda só o que foi feito, num registro que o servidor aceita", () => {
    const done = run(workout, [10, mark(workout, 0, 0)], [200, mark(workout, 0, 1)]);
    expect(doneCount(done)).toBe(2);
    const saved = finishWorkout(done, at(300))!;
    const { id: workoutId, ...log } = saved;
    expect(workoutId).toBe(workout.id);
    expect(workoutLogSchema.parse(log)).toEqual(log);
    expect(log.seconds).toBe(300);
    expect(log.exercises).toHaveLength(1);
    // Sem escolha, a série é de trabalho.
    expect(log.exercises[0]!.sets).toEqual([
      { reps: 10, load_g: 20000, type: "work" },
      { reps: 10, load_g: 20000, type: "work" },
    ]);
    expect(workoutTotals(saved)).toEqual({ sets: 2, volumeGrams: 400000 });
  });

  it("sem série marcada, o treino é guardado mesmo assim: data, duração e exercícios, sem séries (RN-199)", () => {
    const saved = finishWorkout(workout, at(30))!;
    const { id: _id, ...log } = saved;
    expect(workoutLogSchema.parse(log)).toEqual(log);
    expect(log.seconds).toBe(30);
    expect(log.exercises.length).toBe(workout.exercises.length);
    expect(log.exercises.every((exercise) => exercise.sets.length === 0)).toBe(true);
    expect(workoutTotals(saved)).toEqual({ sets: 0, volumeGrams: 0 });
  });

  it("só não há registro quando o treino nem tem exercício", () => {
    expect(finishWorkout(startWorkout(null, {}, T0, newId), at(30))).toBeNull();
  });

  it("com séries marcadas em um exercício, os outros sem marca não entram", () => {
    const saved = finishWorkout(run(workout, [10, mark(workout, 0, 0)]), at(60))!;
    expect(saved.exercises.every((exercise) => exercise.sets.length > 0)).toBe(true);
  });

  it("com o relógio do aparelho atrasado, o treino não termina antes de começar", () => {
    const saved = finishWorkout(run(workout, [0, mark(workout, 0, 0)]), at(-100))!;
    expect(saved.finishedAt).toBe(saved.startedAt);
  });

  it("a última vez de cada exercício vem do treino mais novo que o teve", () => {
    const log = (load: number, exercise = "supino-reto") => ({
      exercises: [{ id: newId(), exercise, name: "x", muscle: "chest" as const, rest_s: 0, sets: [{ reps: 10, load_g: load }] }],
    });
    expect(lastSets([log(30000), log(10, "crucifixo"), log(20000)])).toEqual({
      "supino-reto": [{ reps: 10, load_g: 30000 }],
      crucifixo: [{ reps: 10, load_g: 10 }],
    });
    const twice = { exercises: [...log(1).exercises, ...log(2).exercises] };
    expect(lastSets([twice])["supino-reto"]!.map((s) => s.load_g)).toEqual([1, 2]);
  });
});

describe("a fila sem internet", () => {
  const base = startWorkout(plan, {}, T0, newId);
  const saved = finishWorkout(run(base, [1, mark(base, 0, 0)]), at(60))!;
  const { id: workoutId, ...log } = saved;
  const data: TodayData = { tasks: [], habits: [], workouts: { plans: [], custom: [], last: {}, recent: [] } };
  const op = (n: number) => ({ id: id(n), itemId: workoutId, type: "logWorkout" as const, log });

  it("aceita o treino terminado e mostra na hora, sem repetir no reenvio", () => {
    expect(operationSchema.parse(op(700))).toEqual(op(700));
    const view = applyOperations(data, [op(700), op(701)]);
    expect(view.workouts!.recent.map((w: SavedWorkout) => w.id)).toEqual([workoutId]);
    expect(view.workouts!.last["supino-reto"]).toEqual([{ reps: 10, load_g: 20000, type: "work" }]);
    expect(data.workouts!.recent).toEqual([]);
  });

  it("excluir tira da lista", () => {
    const remove = { id: id(702), itemId: workoutId, type: "deleteWorkout" as const };
    expect(operationSchema.parse(remove)).toEqual(remove);
    expect(applyOperations(data, [op(700), remove]).workouts!.recent).toEqual([]);
  });

  it("dados guardados antes dos treinos continuam valendo", () => {
    const old: TodayData = { tasks: [], habits: [] };
    expect(applyOperations(old, [op(700)]).workouts).toBeUndefined();
  });
});

describe("tipos de série", () => {
  const start = () => startWorkout(plan, {}, T0, newId);

  it("a série muda de tipo e o tipo vai para o treino guardado, de trabalho quando não escolhido", () => {
    const workout = start();
    const typed = run(
      workout,
      [1, { type: "setType", exercise: workout.exercises[0]!.id, set: setKey(workout, 0, 0), value: "warmup" }],
      [2, { type: "setType", exercise: workout.exercises[0]!.id, set: setKey(workout, 0, 2), value: "drop" }],
      [3, mark(workout, 0, 0)],
      [4, mark(workout, 0, 1)],
      [5, mark(workout, 0, 2)],
    );
    const { id: _id, ...saved } = finishWorkout(typed, at(60))!;
    expect(saved.exercises[0]!.sets.map((s) => s.type)).toEqual(["warmup", "work", "drop"]);
    expect(workoutLogSchema.safeParse(saved).success).toBe(true);
  });

  it("recusa um tipo que não existe", () => {
    const workout = start();
    const { id: _id, ...saved } = finishWorkout(run(workout, [1, mark(workout, 0, 0)]), at(60))!;
    saved.exercises[0]!.sets[0] = { ...saved.exercises[0]!.sets[0]!, type: "turbo" as never };
    expect(workoutLogSchema.safeParse(saved).success).toBe(false);
  });

  it("treinos antigos, sem tipo, continuam válidos", () => {
    const old = {
      planId: null, name: "Antigo", startedAt: "2026-01-10T10:00:00Z", finishedAt: "2026-01-10T10:45:00Z", seconds: 2700,
      exercises: [{ id: id(900), exercise: "supino-reto", name: "Supino", muscle: "chest", rest_s: 60, sets: [{ reps: 10, load_g: 20000 }] }],
    };
    expect(workoutLogSchema.safeParse(old).success).toBe(true);
  });

  it("aquecimento e preparatória aparecem nas séries, mas não entram no volume", () => {
    const saved = {
      exercises: [{ sets: [
        { reps: 10, load_g: 10000, type: "warmup" as const },
        { reps: 8, load_g: 15000, type: "prep" as const },
        { reps: 10, load_g: 20000, type: "work" as const },
        { reps: 6, load_g: 15000, type: "drop" as const },
      ] }],
    } as unknown as SavedWorkout;
    expect(workoutTotals(saved)).toEqual({ sets: 4, volumeGrams: 10 * 20000 + 6 * 15000 });
  });

  it("a carga da próxima vez vem da série de trabalho, não do aquecimento", () => {
    const earlier = {
      exercises: [{ ...entry(5), sets: [{ reps: 10, load_g: 5000, type: "warmup" }, { reps: 10, load_g: 20000, type: "work" }] }],
    } as unknown as SavedWorkout;
    const next = startWorkout(plan, lastSets([earlier]), T0, newId);
    expect(next.exercises[0]!.sets.map((s) => s.load_g)).toEqual([20000, 20000, 20000]);
  });

  it("uma série nova repete a anterior, mas não herda aquecimento", () => {
    const workout = start();
    const e = workout.exercises[0]!;
    const warmed = run(workout, [1, { type: "setType", exercise: e.id, set: setKey(workout, 0, 2), value: "warmup" }]);
    const added = run(warmed, [2, { type: "addSet", exercise: e.id, key: newId() }]);
    expect(added.exercises[0]!.sets.at(-1)!.type).toBeUndefined();
    const dropped = run(added, [3, { type: "setType", exercise: e.id, set: added.exercises[0]!.sets.at(-1)!.key, value: "drop" }]);
    const again = run(dropped, [4, { type: "addSet", exercise: e.id, key: newId() }]);
    expect(again.exercises[0]!.sets.at(-1)!.type).toBe("drop");
  });
});
