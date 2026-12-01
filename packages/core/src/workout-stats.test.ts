import { describe, expect, it } from "vitest";
import { applyOperations, type Habit, type TodayData } from "./sync";
import { weekReview } from "./week";
import { bestOf, exerciseProgress, measureOf, mondayOf, timeRecords, weeklyStats } from "./workout-stats";
import type { DoneSet, SavedWorkout } from "./workout-session";
import type { TimerRecord } from "./workout-timer";

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
let counter = 0;

function workout(day: string, sets: [string, DoneSet[]][], seconds = 1800): SavedWorkout {
  counter += 1;
  return {
    id: id(counter), planId: null, name: "T", seconds,
    startedAt: `${day}T15:00:00.000Z`, finishedAt: `${day}T16:00:00.000Z`,
    exercises: sets.map(([exercise, done], i) => ({
      id: id(counter * 100 + i), exercise, name: exercise, muscle: "chest", rest_s: 0, sets: done,
    })),
  };
}
const timed = (day: string, timer: TimerRecord, seconds = 600): SavedWorkout => ({
  ...workout(day, [], seconds), timer,
});
const result = (more: Partial<TimerRecord["result"]> = {}) => ({ completed: true, work_s: 600, rounds: 0, ...more });

describe("semanas", () => {
  it("a semana começa na segunda", () => {
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07");
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
  });

  it("soma treinos, tempo e volume, com as semanas vazias no meio", () => {
    const list = [
      workout("2026-12-08", [["supino-reto", [{ reps: 10, load_g: 20000 }]]], 600),
      workout("2026-12-13", [["supino-reto", [{ reps: 5, load_g: 20000 }]]], 300),
      workout("2026-11-24", [["flexao", [{ reps: 10 }]]], 100),
      workout("2026-01-01", [["flexao", [{ reps: 10 }]]]),
    ];
    const weeks = weeklyStats(list, "2026-12-09", 3);
    expect(weeks).toEqual([
      { start: "2026-11-23", count: 1, seconds: 100, volumeGrams: 0 },
      { start: "2026-11-30", count: 0, seconds: 0, volumeGrams: 0 },
      { start: "2026-12-07", count: 2, seconds: 900, volumeGrams: 300000 },
    ]);
  });

  it("o treino de noite conta no dia de Brasília", () => {
    const late = { ...workout("2026-12-07", []), startedAt: "2026-12-07T01:30:00.000Z" };
    expect(weeklyStats([late], "2026-12-09", 2).map((w) => w.count)).toEqual([1, 0]);
  });
});

describe("cada exercício", () => {
  const list = [
    workout("2026-12-03", [["supino-reto", [{ reps: 6, load_g: 40000 }, { reps: 8, load_g: 40000 }]]]),
    workout("2026-12-01", [["supino-reto", [{ reps: 10, load_g: 30000 }]], ["supino-reto", [{ reps: 2, load_g: 35000 }]]]),
    workout("2026-12-05", [["supino-reto", [{ reps: 12, load_g: 40000 }]], ["flexao", [{ reps: 20 }, { reps: 25 }]], ["prancha", [{ seconds: 60 }]]]),
  ];
  const progress = exerciseProgress(list);
  const of = (key: string) => progress.find((p) => p.exercise === key)!;

  it("junta as sessões em ordem e o mesmo exercício duas vezes no treino é uma sessão", () => {
    expect(of("supino-reto").sessions.map((s) => [s.day, s.maxLoad, s.volumeGrams])).toEqual([
      ["2026-12-01", 35000, 370000],
      ["2026-12-03", 40000, 560000],
      ["2026-12-05", 40000, 480000],
    ]);
  });

  it("o recorde é a maior carga, com o dia em que foi alcançada primeiro e as repetições", () => {
    expect(bestOf(of("supino-reto"))).toEqual({ value: 40000, day: "2026-12-03", reps: 8 });
  });

  it("sem carga, acompanha repetições; sem repetições, o tempo", () => {
    expect(measureOf(of("flexao"))).toBe("reps");
    expect(bestOf(of("flexao"))).toEqual({ value: 25, day: "2026-12-05" });
    expect(measureOf(of("prancha"))).toBe("seconds");
    expect(bestOf(of("prancha")).value).toBe(60);
  });

  it("o treinado mais recentemente vem primeiro", () => {
    const more = exerciseProgress([...list, workout("2026-12-09", [["flexao", [{ reps: 1 }]]])]);
    expect(more[0]!.exercise).toBe("flexao");
  });
});

describe("recordes por tempo", () => {
  const value = (records: ReturnType<typeof timeRecords>, key: string) => records.find((r) => r.key === key)?.value;

  it("guarda a maior distância e o melhor ritmo, sem contar percurso curto no ritmo", () => {
    const run = (day: string, distance_m: number, work_s: number) =>
      timed(day, { config: { kind: "continuous" }, result: result({ distance_m, work_s }) });
    const records = timeRecords([run("2026-12-01", 5000, 1800), run("2026-12-02", 3000, 900), run("2026-12-03", 400, 60)]);
    expect(value(records, "distance")).toBe("5 km");
    expect(value(records, "pace")).toBe("5:00/km");
  });

  it("compara tiros só da mesma distância", () => {
    const sprint = (day: string, distance_m: number, splits: number[]) =>
      timed(day, { config: { kind: "sprints", warmup_s: 0, distance_m, rest_s: 0, rounds: splits.length, cooldown_s: 0 }, result: result({ splits }) });
    const records = timeRecords([sprint("2026-12-01", 400, [95, 90]), sprint("2026-12-02", 400, [92]), sprint("2026-12-03", 200, [40, 0])]);
    expect(value(records, "sprint:400")).toBe("01:30");
    expect(value(records, "sprint:200")).toBe("00:40");
  });

  it("compara AMRAP do mesmo tempo e tarefa, e só os completos", () => {
    const amrap = (rounds: number, note: string, completed = true) =>
      timed("2026-12-01", { config: { kind: "amrap", prepare_s: 0, total_s: 600, note }, result: result({ rounds, completed }) });
    const records = timeRecords([amrap(5, "Cindy"), amrap(7, "cindy"), amrap(20, "Cindy", false), amrap(9, "Outra")]);
    expect(value(records, "amrap:600:cindy")).toBe("7 rodadas");
    expect(value(records, "amrap:600:outra")).toBe("9 rodadas");
  });

  it("no Por tempo, vale o menor tempo da tarefa; bater no limite ou não anotar a tarefa não conta", () => {
    const run = (work_s: number, note?: string, cap_s?: number, completed = true) =>
      timed("2026-12-01", { config: { kind: "fortime", prepare_s: 0, ...(note ? { note } : {}), ...(cap_s ? { cap_s } : {}) }, result: result({ work_s, completed }) }, work_s);
    const records = timeRecords([run(400, "Fran"), run(350, "Fran"), run(100, "Fran", undefined, false), run(300, "Fran", 300), run(50)]);
    expect(records).toEqual([{ key: "fortime:fran", label: "Por tempo: Fran", value: "05:50", day: "2026-12-01" }]);
  });
});

describe("ligação com o hábito e o resumo da semana", () => {
  const habit: Habit = { id: id(900), title: "Treinar", createdAt: "2026-12-01T00:00:00Z", days: [], amounts: {} };
  const data: TodayData = {
    tasks: [], habits: [habit],
    workouts: { plans: [], custom: [], last: {}, recent: [], week: [], habitId: habit.id },
  };
  const { id: workoutId, ...log } = workout("2026-12-08", [["flexao", [{ reps: 10 }]]], 900);
  const op = { id: id(901), itemId: workoutId, type: "logWorkout" as const, log };

  it("o treino guardado marca o hábito no dia dele, na hora", () => {
    const view = applyOperations(data, [op]);
    expect(view.habits[0]!.days).toEqual(["2026-12-08"]);
    expect(view.habits[0]!.amounts).toEqual({ "2026-12-08": 1 });
    expect(data.habits[0]!.days).toEqual([]);
  });

  it("não muda a quantidade de um dia já marcado", () => {
    const marked = { ...data, habits: [{ ...habit, days: ["2026-12-08"], amounts: { "2026-12-08": 5 } }] };
    expect(applyOperations(marked, [op]).habits[0]!.amounts).toEqual({ "2026-12-08": 5 });
  });

  it("sem hábito escolhido, nada é marcado", () => {
    const off = { ...data, workouts: { ...data.workouts!, habitId: null } };
    expect(applyOperations(off, [op]).habits[0]!.days).toEqual([]);
  });

  it("o resumo conta os treinos dos últimos 7 dias, inclusive os que ainda vão subir", () => {
    const view = applyOperations(data, [op, op]);
    expect(weekReview(view, "2026-12-09", id(1)).workouts).toEqual({ count: 1, seconds: 900 });
    expect(weekReview(view, "2026-12-20", id(1)).workouts).toEqual({ count: 0, seconds: 0 });
    const removed = applyOperations(view, [{ id: id(902), itemId: workoutId, type: "deleteWorkout" }]);
    expect(weekReview(removed, "2026-12-09", id(1)).workouts).toEqual({ count: 0, seconds: 0 });
  });

  it("dados guardados antes não têm treinos no resumo", () => {
    expect(weekReview({ tasks: [], habits: [] }, "2026-12-09", id(1)).workouts).toEqual({ count: 0, seconds: 0 });
  });
});
