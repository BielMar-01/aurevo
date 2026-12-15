import { describe, expect, it } from "vitest";
import { applyOperations, operationSchema, type Operation, type TodayData } from "./sync";
import type { LoggedExercise, SavedWorkout } from "./workout-session";
import {
  addSet,
  amountText,
  changeSet,
  isTimedExercise,
  kgText,
  parseKg,
  removeExercise,
  removeSet,
  sameExercises,
  setAmount,
  validateEdit,
} from "./workout-edit";

const ex = (more: Partial<LoggedExercise> = {}): LoggedExercise => ({
  id: "00000000-0000-4000-8000-0000000000b1",
  exercise: "supino-reto",
  name: "Supino reto",
  muscle: "chest",
  rest_s: 90,
  sets: [{ reps: 10, load_g: 20000, type: "work" }],
  ...more,
});

describe("editar um treino terminado: séries (RN-215)", () => {
  it("acrescentar uma série copia a última (tipo, repetições e carga)", () => {
    const base = ex({ sets: [{ reps: 12, load_g: 10000, type: "warmup" }, { reps: 8, load_g: 22500, type: "drop" }] });
    const next = addSet(base);
    expect(next.sets).toHaveLength(3);
    expect(next.sets[2]).toEqual({ reps: 8, load_g: 22500, type: "drop" });
    expect(base.sets).toHaveLength(2); // o original não foi mexido
  });

  it("sem série nenhuma, a nova é uma série comum de 10 repetições; por tempo, 30 segundos", () => {
    expect(addSet(ex({ sets: [] })).sets).toEqual([{ reps: 10, type: "work" }]);
    expect(isTimedExercise(ex({ exercise: "prancha", sets: [] }))).toBe(true);
    expect(addSet(ex({ exercise: "prancha", sets: [] })).sets).toEqual([{ seconds: 30, type: "work" }]);
  });

  it("no limite de 20 séries, nada muda", () => {
    const full = ex({ sets: Array.from({ length: 20 }, () => ({ reps: 5 })) });
    expect(addSet(full)).toBe(full);
  });

  it("tirar uma série mantém as outras na ordem; índice que não existe não faz nada", () => {
    const base = ex({ sets: [{ reps: 1 }, { reps: 2 }, { reps: 3 }] });
    expect(removeSet(base, 1).sets.map((s) => s.reps)).toEqual([1, 3]);
    expect(removeSet(base, 9)).toBe(base);
    expect(removeSet(base, -1)).toBe(base);
    expect(removeSet(base, 0).sets).toHaveLength(2);
  });

  it("mudar repetições, carga e tipo; repetições e tempo não ficam juntos; apagar a carga a tira", () => {
    const base = ex({ sets: [{ reps: 10, load_g: 20000, type: "work" }] });
    expect(changeSet(base, 0, { reps: 12 }).sets[0]).toEqual({ reps: 12, load_g: 20000, type: "work" });
    expect(changeSet(base, 0, { type: "drop" }).sets[0]!.type).toBe("drop");
    expect(changeSet(base, 0, { seconds: 45 }).sets[0]).toEqual({ seconds: 45, load_g: 20000, type: "work" });
    expect(changeSet(changeSet(base, 0, { seconds: 45 }), 0, { reps: 8 }).sets[0]).toEqual({ reps: 8, load_g: 20000, type: "work" });
    expect(changeSet(base, 0, { load_g: undefined }).sets[0]).toEqual({ reps: 10, type: "work" });
    expect(changeSet(base, 5, { reps: 1 })).toBe(base);
    expect(base.sets[0]).toEqual({ reps: 10, load_g: 20000, type: "work" }); // intacto
  });

  it("tirar um exercício, mas o treino fica com pelo menos um", () => {
    const a = ex();
    const b = ex({ id: "00000000-0000-4000-8000-0000000000b2", exercise: "agachamento" });
    expect(removeExercise([a, b], b.id)).toEqual([a]);
    expect(removeExercise([a], a.id)).toEqual([a]);
    expect(removeExercise([a, b], "nao-existe")).toEqual([a, b]);
  });

  it("detecta se mudou alguma coisa", () => {
    expect(sameExercises([ex()], [ex()])).toBe(true);
    expect(sameExercises([ex()], [addSet(ex())])).toBe(false);
  });
});

describe("editar: conferir antes de guardar", () => {
  it("uma lista certa passa; vazia, com série inválida ou repetida, não", () => {
    expect(validateEdit([ex()])).toBeNull();
    expect(validateEdit([ex({ sets: [] })])).toBeNull(); // sem séries é permitido (RN-199)
    expect(validateEdit([])).toMatch(/pelo menos um exercício/);
    expect(validateEdit([ex({ sets: [{ reps: 0 }] })])).toMatch(/Confira as séries \(exercício 1\)/);
    expect(validateEdit([ex(), ex({ sets: [{ reps: 0 }], id: "00000000-0000-4000-8000-0000000000b2" })])).toMatch(/exercício 2/);
    expect(validateEdit([ex(), ex()])).toMatch(/Confira as séries/);
  });

  it("lê a carga em quilos com vírgula ou ponto e devolve gramas", () => {
    expect(parseKg("22,5")).toBe(22500);
    expect(parseKg("22.5")).toBe(22500);
    expect(parseKg("20")).toBe(20000);
    expect(parseKg("0,25")).toBe(250);
    expect(parseKg("")).toBeUndefined();
    expect(parseKg("   ")).toBeUndefined();
    for (const bad of ["abc", "-5", "1,2345", "1,5kg", "9999999"]) expect(parseKg(bad), bad).toBeNull();
  });

  it("mostra a carga como se escreve", () => {
    expect(kgText(22500)).toBe("22,5");
    expect(kgText(20000)).toBe("20");
    expect(kgText(undefined)).toBe("");
  });
});

describe("a edição como operação offline (RN-215)", () => {
  const WORKOUT = "00000000-0000-4000-8000-0000000000f1";
  const saved = (more: Partial<SavedWorkout> = {}): SavedWorkout => ({
    id: WORKOUT, planId: null, name: "Peito", startedAt: "2026-12-10T10:00:00.000Z", finishedAt: "2026-12-10T10:45:00.000Z",
    seconds: 2700, exercises: [ex()], ...more,
  });
  const data = (recent: SavedWorkout[]): TodayData => ({
    tasks: [], habits: [], workouts: { plans: [], custom: [], last: {}, recent },
  });
  const op = (rest: Record<string, unknown>) =>
    ({ id: "00000000-0000-4000-8000-0000000009e1", itemId: WORKOUT, type: "editWorkout", ...rest }) as Operation;

  it("troca as séries do treino na tela, sem mudar o dia, a duração nem o nome", () => {
    const next = [ex({ sets: [{ reps: 10, load_g: 20000 }, { reps: 8, load_g: 22500 }] })];
    const result = applyOperations(data([saved()]), [op({ exercises: next })]).workouts!;
    expect(result.recent[0]!.exercises).toEqual(next);
    expect(result.recent[0]).toMatchObject({ name: "Peito", seconds: 2700, startedAt: "2026-12-10T10:00:00.000Z" });
  });

  it("a carga da última vez acompanha a edição", () => {
    const next = [ex({ sets: [{ reps: 10, load_g: 30000 }] })];
    const result = applyOperations(data([saved()]), [op({ exercises: next })]).workouts!;
    expect(result.last["supino-reto"]).toEqual([{ reps: 10, load_g: 30000 }]);
  });

  it("reenviar dá o mesmo resultado; um treino que não está na tela, ou por tempo, não muda", () => {
    const next = [ex({ sets: [{ reps: 3 }] })];
    const once = applyOperations(data([saved()]), [op({ exercises: next })]);
    expect(applyOperations(data([saved()]), [op({ exercises: next }), op({ exercises: next })])).toEqual(once);
    expect(applyOperations(data([]), [op({ exercises: next })]).workouts!.recent).toEqual([]);
    const timed = saved({ exercises: [], timer: { config: { kind: "continuous" }, result: { completed: true, work_s: 60 } } as never });
    expect(applyOperations(data([timed]), [op({ exercises: next })]).workouts!.recent[0]!.exercises).toEqual([]);
    expect(applyOperations({ tasks: [], habits: [] }, [op({ exercises: next })]).workouts).toBeUndefined();
  });

  it("depois de excluir, editar não traz o treino de volta", () => {
    const del = { id: "00000000-0000-4000-8000-0000000009e2", itemId: WORKOUT, type: "deleteWorkout" } as Operation;
    const result = applyOperations(data([saved()]), [del, op({ exercises: [ex({ sets: [{ reps: 3 }] })] })]).workouts!;
    expect(result.recent).toEqual([]);
  });

  it("a operação confere o formato: 1 a 40 exercícios, séries válidas, sem repetir", () => {
    expect(operationSchema.safeParse(op({ exercises: [ex()] })).success).toBe(true);
    expect(operationSchema.safeParse(op({ exercises: [ex({ sets: [] })] })).success).toBe(true);
    expect(operationSchema.safeParse(op({ exercises: [] })).success).toBe(false);
    expect(operationSchema.safeParse(op({ exercises: [ex(), ex()] })).success).toBe(false);
    expect(operationSchema.safeParse(op({ exercises: [ex({ sets: [{ reps: 0 }] })] })).success).toBe(false);
    expect(operationSchema.safeParse(op({ exercises: Array.from({ length: 41 }, (_, n) => ex({ id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}` })) })).success).toBe(false);
    expect(operationSchema.safeParse(op({})).success).toBe(false);
  });
});

describe("editar: a quantidade de cada série (RN-215)", () => {
  it("põe repetições, ou tempo se o exercício é por tempo", () => {
    expect(setAmount(ex({ sets: [{ reps: 10, type: "work" }] }), 0, 12).sets[0]).toEqual({ type: "work", reps: 12 });
    const plank = ex({ exercise: "prancha", sets: [{ seconds: 30, type: "work" }] });
    expect(setAmount(plank, 0, 45).sets[0]).toEqual({ type: "work", seconds: 45 });
  });

  it("apagar deixa em branco, e a lista com série em branco não pode ser guardada", () => {
    const blank = setAmount(ex(), 0, undefined);
    expect(blank.sets[0]).toEqual({ load_g: 20000, type: "work" });
    expect(amountText(blank.sets[0]!)).toBe("");
    expect(validateEdit([blank])).toMatch(/Confira as séries/);
    expect(validateEdit([setAmount(blank, 0, 8)])).toBeNull();
  });

  it("o texto do campo mostra as repetições ou o tempo", () => {
    expect(amountText({ reps: 10 })).toBe("10");
    expect(amountText({ seconds: 45 })).toBe("45");
  });

  it("índice que não existe não faz nada, e o original não é mexido", () => {
    const base = ex();
    expect(setAmount(base, 3, 5)).toBe(base);
    setAmount(base, 0, 99);
    expect(base.sets[0]!.reps).toBe(10);
  });
});
