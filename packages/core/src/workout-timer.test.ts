import { describe, expect, it } from "vitest";
import { workoutLogSchema } from "./workout-session";
import {
  describeTimer,
  formatDistance,
  formatPace,
  parseKilometers,
  reduceTimer,
  startTimer,
  TABATA,
  TIMER_DEFAULTS,
  TIMER_KINDS,
  timerConfigSchema,
  timerOutcome,
  timerPhases,
  timerState,
  timerSummary,
  type ActiveTimer,
  type TimerAction,
  type TimerConfig,
  type TimerKind,
} from "./workout-timer";

const T0 = Date.parse("2026-12-01T10:00:00.000Z");
const at = (seconds: number) => T0 + seconds * 1000;
const start = (config: TimerConfig) => startTimer("00000000-0000-0000-0000-000000000001", config, T0);
const run = (timer: ActiveTimer, ...steps: [number, TimerAction][]) =>
  steps.reduce((current, [seconds, action]) => reduceTimer(current, action, at(seconds)), timer);
const where = (timer: ActiveTimer, seconds: number) => {
  const state = timerState(timer, at(seconds));
  return state.finished ? "fim" : [state.phase!.type, state.phase!.round ?? "-", state.left ?? "aberta"].join(" ");
};
const ok = (config: unknown) => timerConfigSchema.safeParse(config).success;

describe("os modelos", () => {
  it("os valores iniciais de cada um são válidos", () => {
    for (const kind of Object.keys(TIMER_KINDS) as TimerKind[]) {
      expect(ok(TIMER_DEFAULTS[kind]), kind).toBe(true);
      expect(timerPhases(TIMER_DEFAULTS[kind]).length, kind).toBeGreaterThan(0);
    }
    expect(ok(TABATA)).toBe(true);
  });

  it("recusa o que não faz sentido", () => {
    expect(ok({ ...TABATA, work_s: 0 })).toBe(false);
    expect(ok({ ...TABATA, rounds: 101 })).toBe(false);
    expect(ok({ ...TABATA, work_s: 3600, rounds: 100 })).toBe(false);
    expect(ok({ ...TABATA, extra: 1 })).toBe(false);
    expect(ok({ ...TIMER_DEFAULTS.rounds, warn_s: 60, work_s: 60 })).toBe(false);
    expect(ok({ ...TIMER_DEFAULTS.sprints, distance_m: 400 })).toBe(false);
    expect(ok({ ...TIMER_DEFAULTS.sprints, work_s: undefined })).toBe(false);
    expect(ok({ ...TIMER_DEFAULTS.sprints, work_s: undefined, distance_m: 400 })).toBe(true);
    expect(ok({ kind: "emom", prepare_s: 0, minutes: 10, note: " " })).toBe(false);
    expect(ok({ kind: "outro" })).toBe(false);
  });

  it("monta as fases sem pausa depois da última rodada e sem fases de zero segundo", () => {
    expect(timerPhases({ ...TABATA, rounds: 2 }).map((p) => `${p.type}:${p.seconds}`)).toEqual([
      "prepare:10", "work:20", "rest:10", "work:20",
    ]);
    expect(timerPhases({ kind: "interval", prepare_s: 0, work_s: 30, rest_s: 0, rounds: 2 }).map((p) => p.type)).toEqual(["work", "work"]);
    expect(timerPhases({ kind: "emom", prepare_s: 0, minutes: 3 })).toHaveLength(3);
    expect(describeTimer(TABATA)).toBe("8 rodadas de 20 s, com 10 s de pausa");
    expect(describeTimer({ ...TIMER_DEFAULTS.sprints, work_s: undefined, distance_m: 400 })).toBe("6 tiros de 400 m, recuperação de 1 min 30 s");
  });
});

describe("a fase atual sai do relógio", () => {
  const tabata = start({ ...TABATA, rounds: 2 });

  it("passa sozinha de uma fase para a outra e acaba", () => {
    expect(where(tabata, 0)).toBe("prepare - 10");
    expect(where(tabata, 9.2)).toBe("prepare - 1");
    expect(where(tabata, 10)).toBe("work 1 20");
    expect(where(tabata, 30)).toBe("rest 1 10");
    expect(where(tabata, 40)).toBe("work 2 20");
    expect(where(tabata, 59.9)).toBe("work 2 1");
    expect(where(tabata, 60)).toBe("fim");
    // Aberto muito depois, o tempo para onde a sequência acabou.
    expect(timerState(tabata, at(9999)).elapsed).toBe(60);
    expect(timerState(tabata, at(35)).next?.type).toBe("work");
  });

  it("com a hora da tela um instante atrás, não mostra mais que o marcado", () => {
    expect(timerState(tabata, T0 - 200).left).toBe(10);
  });

  it("a pausa segura tudo", () => {
    const paused = run(tabata, [15, { type: "pause" }]);
    expect(where(paused, 500)).toBe("work 1 15");
    expect(where(run(paused, [500, { type: "resume" }]), 505)).toBe("work 1 10");
  });

  it("pular encerra só a fase indicada, e um toque repetido não pula a seguinte", () => {
    const skipped = run(tabata, [3, { type: "next", phase: 0 }], [3.1, { type: "next", phase: 0 }]);
    expect(where(skipped, 3.1)).toBe("work 1 20");
    expect(where(skipped, 23.5)).toBe("rest 1 10");
  });

  it("o esforço com tempo marcado não se pula", () => {
    expect(run(tabata, [15, { type: "next", phase: 1 }]).marks).toEqual([]);
    const amrap = start({ kind: "amrap", prepare_s: 0, total_s: 60 });
    expect(run(amrap, [5, { type: "next", phase: 0 }]).marks).toEqual([]);
  });

  it("o tiro por distância espera a pessoa dizer que terminou", () => {
    const sprints = start({ kind: "sprints", warmup_s: 0, distance_m: 400, rest_s: 30, rounds: 2, cooldown_s: 0 });
    expect(where(sprints, 500)).toBe("work 1 aberta");
    expect(timerState(sprints, at(92)).inPhase).toBe(92);
    const first = run(sprints, [92, { type: "next", phase: 0 }]);
    expect(where(first, 100)).toBe("rest 1 22");
    expect(where(first, 122)).toBe("work 2 aberta");
    const done = run(first, [210, { type: "next", phase: 2 }]);
    expect(where(done, 211)).toBe("fim");
    expect(timerOutcome(done, at(400))!.result).toEqual({ completed: true, work_s: 180, rounds: 2, splits: [92, 88] });
    expect(timerOutcome(done, at(400))!.seconds).toBe(210);
  });

  it("no Por tempo, o limite encerra; terminar antes vale como completo", () => {
    const capped = start({ kind: "fortime", prepare_s: 0, cap_s: 60 });
    expect(where(capped, 59)).toBe("work - 1");
    expect(where(capped, 60)).toBe("fim");
    const quick = run(capped, [42, { type: "next", phase: 0 }]);
    expect(timerOutcome(quick, at(80))).toMatchObject({ seconds: 42, result: { completed: true, work_s: 42 } });
    expect(where(start({ kind: "fortime", prepare_s: 0 }), 5000)).toBe("work - aberta");
  });
});

describe("o que se guarda", () => {
  const tabata = start({ ...TABATA, rounds: 3 });

  it("o treino completo conta as rodadas e o tempo em esforço", () => {
    const outcome = timerOutcome(tabata, at(1000))!;
    expect(outcome.result).toEqual({ completed: true, work_s: 60, rounds: 3 });
    expect(outcome.seconds).toBe(90);
    expect(outcome.finishedAt).toBe(new Date(at(90)).toISOString());
  });

  it("as pausas empurram o horário do fim, mas não contam no tempo", () => {
    const paused = run(tabata, [15, { type: "pause" }], [115, { type: "resume" }]);
    expect(timerOutcome(paused, at(1000))).toMatchObject({ seconds: 90, finishedAt: new Date(at(190)).toISOString() });
  });

  it("encerrando antes, vale só o que foi feito", () => {
    const ended = run(tabata, [45, { type: "end" }]);
    expect(timerState(ended, at(300))).toMatchObject({ finished: true, elapsed: 45 });
    expect(timerOutcome(ended, at(300))).toMatchObject({ seconds: 45, result: { completed: false, rounds: 1, work_s: 25 } });
  });

  it("sem ter começado o esforço, não há o que guardar", () => {
    expect(timerOutcome(run(tabata, [5, { type: "end" }]), at(6))).toBeNull();
    expect(timerOutcome(start(TIMER_DEFAULTS.continuous), at(0.5))).toBeNull();
  });

  it("no AMRAP, as rodadas são as contadas", () => {
    const amrap = run(
      start({ kind: "amrap", prepare_s: 0, total_s: 60 }),
      [10, { type: "count", by: 1 }], [20, { type: "count", by: 1 }], [21, { type: "count", by: -1 }], [40, { type: "count", by: 1 }],
    );
    expect(timerOutcome(amrap, at(61))!.result).toEqual({ completed: true, work_s: 60, rounds: 2 });
    expect(run(start(TIMER_DEFAULTS.amrap), [1, { type: "count", by: -1 }]).count).toBe(0);
  });

  it("o registro por tempo é aceito sem exercícios, e um registro vazio não", () => {
    const outcome = timerOutcome(tabata, at(1000))!;
    const log = {
      planId: null, name: "Intervalado", startedAt: outcome.startedAt, finishedAt: outcome.finishedAt,
      seconds: outcome.seconds, exercises: [],
      timer: { config: tabata.config, result: outcome.result },
    };
    expect(workoutLogSchema.safeParse(log).success).toBe(true);
    const { timer: _, ...empty } = log;
    expect(workoutLogSchema.safeParse(empty).success).toBe(false);
  });

  it("resume o treino com distância e ritmo", () => {
    expect(timerSummary({ config: { kind: "continuous" }, result: { completed: true, work_s: 1800, rounds: 0, distance_m: 5000 } }, 1800)).toBe("30:00 · 5 km · 6:00/km");
    expect(timerSummary({ config: { ...TABATA }, result: { completed: false, work_s: 100, rounds: 5 } }, 150)).toBe("02:30 · 5 de 8 rodadas");
    expect(timerSummary({ config: { kind: "sprints", warmup_s: 0, distance_m: 400, rest_s: 60, rounds: 2, cooldown_s: 0 }, result: { completed: true, work_s: 180, rounds: 2, splits: [92, 88] } }, 240)).toBe("04:00 · 2 de 2 tiros de 400 m · média 01:30");
    expect(timerSummary({ config: TIMER_DEFAULTS.fortime, result: { completed: true, work_s: 300, rounds: 0 } }, 300)).toBe("05:00");
    expect(timerSummary({ config: TIMER_DEFAULTS.amrap, result: { completed: true, work_s: 720, rounds: 1 } }, 730)).toBe("12:10 · 1 rodada");
  });

  it("lê e escreve distância e ritmo", () => {
    expect([400, 1000, 5250].map(formatDistance)).toEqual(["400 m", "1 km", "5,25 km"]);
    expect(parseKilometers("5,2")).toBe(5200);
    expect(parseKilometers("0.4 km")).toBe(400);
    expect(parseKilometers("")).toBeUndefined();
    expect(parseKilometers("0")).toBeNull();
    expect(parseKilometers("cinco")).toBeNull();
    expect(formatPace(1650, 5000)).toBe("5:30/km");
  });
});
