import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { workoutLogSchema } from "../../core/src/workout-session";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
let couple: string;

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;

const exercise = (more: Record<string, unknown> = {}) => ({
  id: randomUUID(), exercise: "supino-reto", name: "Supino reto com barra", muscle: "chest", rest_s: 90,
  sets: [{ reps: 10, load_g: 22500 }, { seconds: 45 }], ...more,
});
const COLUMNS = "(id, owner_id, plan_id, name, started_at, finished_at, seconds, exercises)";
async function log(user: string, more: { id?: string; owner?: string; plan?: string | null; start?: string; end?: string; seconds?: number; exercises?: unknown } = {}) {
  const id = more.id ?? randomUUID();
  await h.as(user, `insert into workout_logs ${COLUMNS} values ($1,$2,$3,'Treino A',$4,$5,$6,$7)`, [
    id, more.owner ?? user, more.plan ?? null, more.start ?? "2026-01-10T10:00:00Z",
    more.end ?? "2026-01-10T10:45:00Z", more.seconds ?? 2700, JSON.stringify(more.exercises ?? [exercise()]),
  ]);
  return id;
}

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
  couple = await value<string>(ANA, "select create_couple_space()");
  const code = await value<string>(ANA, "select create_invite($1)", [couple]);
  await h.as(BIA, "select accept_invite($1)", [code]);
});

describe("o registro é só de quem treinou", () => {
  it("ninguém mais vê, nem no Casal com a ficha compartilhada", async () => {
    const plan = randomUUID();
    await h.as(ANA, "insert into workout_plans (id, space_id, owner_id, name) values ($1,$2,$3,'Treino A')", [plan, couple, ANA]);
    const mine = await log(BIA, { plan });
    expect(await rows(ANA, "select id from workout_logs")).toEqual([]);
    expect(await rows(ANA, "delete from workout_logs where id=$1 returning id", [mine])).toEqual([]);
    expect(await rows(BIA, "select id from workout_logs")).toHaveLength(1);
    await expect(h.as(null, "select * from workout_logs")).rejects.toThrow(/permission denied/);
  });

  it("não dá para gravar em nome de outra pessoa nem mudar um treino já gravado", async () => {
    await expect(log(ANA, { owner: BIA })).rejects.toThrow(/row-level security/);
    const id = await log(ANA);
    await expect(h.as(ANA, "update workout_logs set seconds=1 where id=$1", [id])).rejects.toThrow(/permission denied/);
  });

  it("reenviar o mesmo treino não grava duas vezes", async () => {
    const id = await log(ANA);
    await expect(log(ANA, { id })).rejects.toThrow(/duplicate key/);
  });

  it("entra mesmo que a ficha já não exista", async () => {
    await expect(log(ANA, { plan: randomUUID() })).resolves.toBeTruthy();
  });

  it("quem apaga é quem treinou", async () => {
    const id = await log(ANA);
    expect(await rows(ANA, "delete from workout_logs where id=$1 returning id", [id])).toHaveLength(1);
  });
});

describe("o que cabe num registro", () => {
  it("o banco e o app aceitam e recusam as mesmas coisas", async () => {
    const one = exercise();
    const cases: [unknown, boolean][] = [
      [[exercise()], true],
      [[exercise({ rest_s: 0, sets: [{ reps: 1 }] })], true],
      [Array.from({ length: 40 }, () => exercise()), true],
      [[], false],
      [Array.from({ length: 41 }, () => exercise()), false],
      [[one, one], false],
      // Sem séries marcadas o treino entra mesmo assim (RN-199).
      [[exercise({ sets: [] })], true],
      [[exercise({ sets: Array.from({ length: 21 }, () => ({ reps: 1 })) })], false],
      [[exercise({ sets: undefined })], false],
      [[exercise({ sets: "x" })], false],
      [[exercise({ sets: [{}] })], false],
      [[exercise({ sets: [{ reps: 10, seconds: 3 }] })], false],
      [[exercise({ sets: [{ reps: 0 }] })], false],
      [[exercise({ sets: [{ reps: 2.5 }] })], false],
      [[exercise({ sets: [{ reps: 10, load_g: -1 }] })], false],
      [[exercise({ sets: [{ reps: 10, done: true }] })], false],
      [[exercise({ muscle: "nuca" })], false],
      [[exercise({ name: " " })], false],
      [[exercise({ rest_s: 901 })], false],
      [[exercise({ outra: 1 })], false],
    ];
    for (const [exercises, ok] of cases) {
      const label = JSON.stringify(exercises).slice(0, 160);
      const app = workoutLogSchema.safeParse({
        planId: null, name: "T", startedAt: "2026-01-10T10:00:00Z", finishedAt: "2026-01-10T11:00:00Z", seconds: 60, exercises,
      }).success;
      expect(app, "app: " + label).toBe(ok);
      const saved = log(ANA, { exercises });
      if (ok) await expect(saved, label).resolves.toBeTruthy();
      else await expect(saved, label).rejects.toThrow(/check constraint/);
    }
  });

  it("não termina antes de começar nem dura mais de um dia", async () => {
    await expect(log(ANA, { end: "2026-01-10T09:59:59Z" })).rejects.toThrow(/check constraint/);
    await expect(log(ANA, { seconds: 86401 })).rejects.toThrow(/check constraint/);
    await expect(log(ANA, { seconds: -1 })).rejects.toThrow(/check constraint/);
  });
});

describe("dias ativos e exclusão", () => {
  it("treinar conta no dia em que o treino foi feito, no horário de Brasília", async () => {
    await log(ANA, { start: "2026-03-05T01:30:00Z", end: "2026-03-05T02:00:00Z" });
    expect(await admin("select 1 from activity_days where user_id=$1 and day='2026-03-04'", [ANA])).toHaveLength(1);
  });

  it("excluir a conta apaga os treinos da pessoa, e só eles", async () => {
    await log(BIA);
    await h.as(BIA, "select delete_my_account()");
    expect(await admin("select 1 from workout_logs where owner_id=$1", [BIA])).toEqual([]);
    expect((await admin("select 1 from workout_logs where owner_id=$1", [ANA])).length).toBeGreaterThan(0);
  });
});

describe("tipo da série", () => {
  const typed = (type: unknown) => [exercise({ sets: [{ reps: 10, load_g: 10000, type }] })];

  it.each(["work", "warmup", "prep", "drop", "biset", "triset", "restpause", "failure"])("aceita %s", async (type) => {
    await expect(log(ANA, { exercises: typed(type) })).resolves.toBeTruthy();
  });

  it.each(["turbo", "", 3, null])("recusa %j", async (type) => {
    await expect(log(ANA, { exercises: typed(type) })).rejects.toThrow(/check constraint/);
  });

  it("o treino sem tipo, de antes, continua valendo", async () => {
    await expect(log(ANA, { exercises: [exercise()] })).resolves.toBeTruthy();
  });
});
