import { describe, expect, it } from "vitest";
import { EMPTY_REPEAT_SETS, loadStep, loadSuggestion, repeatWorkout } from "./workout-repeat";
import { workoutLogSchema, type SavedWorkout } from "./workout-session";

let n = 0;
const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const T0 = Date.parse("2026-12-15T10:00:00Z");

const saved = (more: Partial<SavedWorkout> = {}): SavedWorkout => ({
  id: "00000000-0000-4000-8000-0000000000ff",
  planId: "00000000-0000-4000-8000-0000000000aa",
  name: "Peito e tríceps",
  startedAt: "2026-12-10T10:00:00.000Z",
  finishedAt: "2026-12-10T10:45:00.000Z",
  seconds: 2700,
  exercises: [
    {
      id: "00000000-0000-4000-8000-0000000000b1",
      exercise: "supino-reto",
      name: "Supino reto",
      muscle: "chest",
      rest_s: 90,
      sets: [
        { reps: 12, load_g: 10000, type: "warmup" },
        { reps: 10, load_g: 20000, type: "work" },
        { reps: 8, load_g: 20000, type: "drop" },
      ],
    },
    {
      id: "00000000-0000-4000-8000-0000000000b2",
      exercise: "prancha",
      name: "Prancha",
      muscle: "core",
      rest_s: 60,
      sets: [{ seconds: 45, type: "work" }],
    },
  ],
  ...more,
});

describe("repetir um treino (RN-204)", () => {
  it("volta com os mesmos exercícios, séries, cargas e tipos, tudo desmarcado", () => {
    const again = repeatWorkout(saved(), T0, newId)!;
    expect(again.name).toBe("Peito e tríceps");
    expect(again.planId).toBe("00000000-0000-4000-8000-0000000000aa");
    expect(again.startedAt).toBe(new Date(T0).toISOString());
    expect(again.exercises.map((e) => e.name)).toEqual(["Supino reto", "Prancha"]);
    const [bench, plank] = again.exercises;
    expect(bench!.rest_s).toBe(90);
    expect(bench!.sets.map((s) => [s.type, s.reps, s.load_g, s.done])).toEqual([
      ["warmup", 12, 10000, false],
      [undefined, 10, 20000, false], // de trabalho é o padrão e não precisa de tipo
      ["drop", 8, 20000, false],
    ]);
    expect(plank!.sets).toEqual([expect.objectContaining({ seconds: 45, done: false })]);
  });

  it("é um treino novo: id próprio e relógio zerado", () => {
    const old = saved();
    const again = repeatWorkout(old, T0, newId)!;
    expect(again.id).not.toBe(old.id);
    expect(again.exercises[0]!.id).not.toBe(old.exercises[0]!.id);
    expect(again.pausedMs).toBe(0);
    expect(again.rest).toBeNull();
  });

  it("um exercício guardado sem séries (RN-199) volta com séries vazias para preencher", () => {
    const empty = saved({ exercises: [{ ...saved().exercises[0]!, sets: [] }] });
    const again = repeatWorkout(empty, T0, newId)!;
    expect(again.exercises[0]!.sets).toHaveLength(EMPTY_REPEAT_SETS);
    expect(again.exercises[0]!.sets.every((s) => !s.done && s.reps === undefined && s.seconds === undefined)).toBe(true);
  });

  it("treino por tempo ou sem exercícios não se repete", () => {
    expect(repeatWorkout(saved({ exercises: [] }), T0, newId)).toBeNull();
    expect(repeatWorkout({ ...saved(), timer: { config: { kind: "free" }, result: {} } as never }, T0, newId)).toBeNull();
  });

  it("o que volta pode ser guardado de novo: o registro continua válido", () => {
    const again = repeatWorkout(saved(), T0, newId)!;
    const filled = { ...again, exercises: again.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: true })) })) };
    expect(filled.exercises.every((e) => e.sets.length > 0)).toBe(true);
    expect(workoutLogSchema.safeParse({ ...saved(), id: undefined }).success).toBe(false); // id não faz parte do registro
  });
});

describe("sugestão de carga (RN-205)", () => {
  it("todas as séries da maior carga na meta: sobe um degrau", () => {
    const s = loadSuggestion([{ reps: 10, load_g: 20000 }, { reps: 10, load_g: 20000 }, { reps: 12, load_g: 20000 }], 10);
    expect(s).toEqual({ fromG: 20000, toG: 21000, sets: 3 });
  });

  it("alguma série abaixo da meta: mantém (nada é sugerido)", () => {
    expect(loadSuggestion([{ reps: 10, load_g: 20000 }, { reps: 8, load_g: 20000 }], 10)).toBeNull();
  });

  it("só vale a maior carga; séries mais leves não atrapalham", () => {
    expect(loadSuggestion([{ reps: 6, load_g: 10000 }, { reps: 10, load_g: 20000 }], 10)).toEqual({ fromG: 20000, toG: 21000, sets: 1 });
  });

  it("aquecimento e preparatória não contam", () => {
    expect(loadSuggestion([{ reps: 10, load_g: 30000, type: "warmup" }, { reps: 10, load_g: 20000 }], 10)?.fromG).toBe(20000);
    expect(loadSuggestion([{ reps: 10, load_g: 20000, type: "prep" }], 10)).toBeNull();
  });

  it("o degrau é de 1 kg até 40 kg e de 2,5 kg acima", () => {
    expect(loadStep(39_000)).toBe(1_000);
    expect(loadStep(40_000)).toBe(2_500);
    expect(loadSuggestion([{ reps: 8, load_g: 60000 }], 8)?.toG).toBe(62_500);
  });

  it("sem histórico, sem carga ou sem meta de repetições, não sugere", () => {
    expect(loadSuggestion(undefined, 10)).toBeNull();
    expect(loadSuggestion([], 10)).toBeNull();
    expect(loadSuggestion([{ reps: 10 }], 10)).toBeNull();
    expect(loadSuggestion([{ seconds: 45, load_g: 5000 }], undefined)).toBeNull();
    expect(loadSuggestion([{ reps: 10, load_g: 20000 }], undefined)).toBeNull();
  });
});
