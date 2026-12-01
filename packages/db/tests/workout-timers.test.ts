import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  TABATA,
  TIMER_DEFAULTS,
  timerRecordSchema,
} from "../../core/src/workout-timer";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";

let h: Awaited<ReturnType<typeof createDatabase>>;

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
});

const result = (more: Record<string, unknown> = {}) => ({ completed: true, work_s: 160, rounds: 8, ...more });
const record = (config: unknown, extra: Record<string, unknown> = {}) => ({ config, result: result(), ...extra });
const save = (timer: unknown, exercises: unknown = []) =>
  h.as(
    ANA,
    "insert into workout_logs (id, owner_id, name, started_at, finished_at, seconds, exercises, timer) values ($1,$2,'Intervalado','2026-01-10T10:00:00Z','2026-01-10T10:10:00Z',600,$3,$4)",
    [randomUUID(), ANA, JSON.stringify(exercises), timer === null ? null : JSON.stringify(timer)],
  );
const exercise = {
  id: randomUUID(), exercise: "supino-reto", name: "Supino", muscle: "chest", rest_s: 0, sets: [{ reps: 10 }],
};

describe("registro de um treino por tempo", () => {
  it("o banco e o app aceitam e recusam as mesmas coisas", async () => {
    const sprint = { ...TIMER_DEFAULTS.sprints, work_s: undefined, distance_m: 400 };
    const cases: [unknown, boolean][] = [
      ...Object.values(TIMER_DEFAULTS).map((config): [unknown, boolean] => [record(config), true]),
      [record(TABATA), true],
      [record(sprint, { result: result({ splits: [92, 88], distance_m: 800 }) }), true],
      [record({ ...TIMER_DEFAULTS.emom, note: "10 burpees" }), true],
      [record({ ...TIMER_DEFAULTS.fortime, cap_s: 600 }), true],
      [record({ kind: "continuous", target_s: 1800 }), true],
      [record({ kind: "outro" }), false],
      [record({ ...TABATA, work_s: 0 }), false],
      [record({ ...TABATA, rounds: 101 }), false],
      [record({ ...TABATA, rounds: 2.5 }), false],
      [record({ ...TABATA, prepare_s: undefined }), false],
      [record({ ...TABATA, minutes: 3 }), false],
      [record({ ...TIMER_DEFAULTS.rounds, work_s: 60, warn_s: 60 }), false],
      [record({ ...TIMER_DEFAULTS.rounds, warn_s: "10" }), false],
      [record({ ...TIMER_DEFAULTS.sprints, distance_m: 400 }), false],
      [record({ ...TIMER_DEFAULTS.sprints, work_s: undefined }), false],
      [record({ ...sprint, distance_m: 5 }), false],
      [record({ ...TIMER_DEFAULTS.amrap, total_s: 59 }), false],
      [record({ ...TIMER_DEFAULTS.emom, note: " " }), false],
      [record({ ...TIMER_DEFAULTS.emom, note: "x".repeat(201) }), false],
      [record(TABATA, { result: result({ completed: "sim" }) }), false],
      [record(TABATA, { result: result({ rounds: -1 }) }), false],
      [record(TABATA, { result: result({ work_s: undefined }) }), false],
      [record(TABATA, { result: result({ distance_m: 0 }) }), false],
      [record(TABATA, { result: result({ splits: [1.5] }) }), false],
      [record(TABATA, { result: result({ splits: Array(101).fill(1) }) }), false],
      [record(TABATA, { result: result({ outra: 1 }) }), false],
      [record(TABATA, { outra: 1 }), false],
      [{ config: TABATA }, false],
      [[], false],
    ];
    for (const [timer, ok] of cases) {
      const clean = JSON.parse(JSON.stringify(timer));
      const label = JSON.stringify(clean).slice(0, 200);
      expect(timerRecordSchema.safeParse(clean).success, "app: " + label).toBe(ok);
      if (ok) await expect(save(clean), label).resolves.toBeTruthy();
      else await expect(save(clean), label).rejects.toThrow(/check constraint/);
    }
  });

  it("é séries ou tempo: nem os dois, nem nenhum", async () => {
    await expect(save(record(TABATA), [exercise])).rejects.toThrow(/check constraint/);
    await expect(save(null, [])).rejects.toThrow(/check constraint/);
    await expect(save(null, [exercise])).resolves.toBeTruthy();
  });
});
