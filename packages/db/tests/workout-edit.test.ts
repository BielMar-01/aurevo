import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await h.as<Record<string, T>>(user, sql, params)).rows[0] ?? {})[0] as T;

const exercise = (more: Record<string, unknown> = {}) => ({
  id: randomUUID(), exercise: "supino-reto", name: "Supino reto", muscle: "chest", rest_s: 90,
  sets: [{ reps: 10, load_g: 20000, type: "work" }], ...more,
});
async function log(user: string, exercises: unknown[] = [exercise()], extra: { timer?: object } = {}) {
  const id = randomUUID();
  if (extra.timer) {
    await h.as(user, `insert into workout_logs (id, owner_id, name, started_at, finished_at, seconds, exercises, timer)
      values ($1,$2,'Corrida','2026-01-10T10:00:00Z','2026-01-10T10:30:00Z',1800,'[]'::jsonb,$3)`, [id, user, JSON.stringify(extra.timer)]);
    return id;
  }
  await h.as(user, `insert into workout_logs (id, owner_id, name, started_at, finished_at, seconds, exercises)
    values ($1,$2,'Peito','2026-01-10T10:00:00Z','2026-01-10T10:45:00Z',2700,$3)`, [id, user, JSON.stringify(exercises)]);
  return id;
}
const edit = (user: string, id: string, exercises: unknown) =>
  value<boolean>(user, "select edit_workout_log($1, $2::jsonb)", [id, JSON.stringify(exercises)]);
const stored = async (id: string) => (await admin<{ exercises: { sets: unknown[] }[] }>("select exercises from workout_logs where id = $1", [id]))[0]!.exercises;

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

describe("editar um treino terminado (RN-215)", () => {
  it("troca as séries e o resto do treino fica como estava", async () => {
    const id = await log(ANA);
    const before = (await admin("select name, started_at, finished_at, seconds, plan_id from workout_logs where id = $1", [id]))[0];
    const next = [exercise({ sets: [{ reps: 10, load_g: 20000 }, { reps: 8, load_g: 22500, type: "drop" }, { reps: 6, load_g: 22500 }] })];
    expect(await edit(ANA, id, next)).toBe(true);
    expect((await stored(id))[0]!.sets).toHaveLength(3);
    expect((await admin("select name, started_at, finished_at, seconds, plan_id from workout_logs where id = $1", [id]))[0]).toEqual(before);
  });

  it("serve para preencher um treino que foi guardado sem séries (RN-199)", async () => {
    const id = await log(ANA, [exercise({ sets: [] })]);
    expect((await stored(id))[0]!.sets).toEqual([]);
    expect(await edit(ANA, id, [exercise({ sets: [{ reps: 12, load_g: 15000 }] })])).toBe(true);
    expect((await stored(id))[0]!.sets).toHaveLength(1);
  });

  it("repetir a mesma edição dá o mesmo resultado (a fila reenvia)", async () => {
    const id = await log(ANA);
    const next = [exercise({ sets: [{ reps: 5, load_g: 30000 }] })];
    await edit(ANA, id, next);
    await edit(ANA, id, next);
    expect(await stored(id)).toEqual(next);
  });

  it("pode tirar um exercício, mas o treino continua com pelo menos um", async () => {
    const id = await log(ANA, [exercise(), exercise({ exercise: "agachamento", name: "Agachamento" })]);
    expect(await edit(ANA, id, [exercise()])).toBe(true);
    expect(await stored(id)).toHaveLength(1);
    await expect(edit(ANA, id, [])).rejects.toThrow(/check constraint/);
    expect(await stored(id)).toHaveLength(1);
  });

  it("as regras de um treino novo valem na edição", async () => {
    const id = await log(ANA);
    await expect(edit(ANA, id, [exercise({ sets: Array.from({ length: 21 }, () => ({ reps: 1 })) })])).rejects.toThrow(/check constraint/);
    await expect(edit(ANA, id, [exercise({ sets: [{ reps: 10, seconds: 3 }] })])).rejects.toThrow(/check constraint/);
    await expect(edit(ANA, id, [exercise({ sets: [{ reps: 0 }] })])).rejects.toThrow(/check constraint/);
    await expect(edit(ANA, id, [exercise({ muscle: "nuca" })])).rejects.toThrow(/check constraint/);
    await expect(edit(ANA, id, [exercise({ outra: 1 })])).rejects.toThrow(/check constraint/);
    const one = exercise();
    await expect(edit(ANA, id, [one, one])).rejects.toThrow(/check constraint/);
    expect((await stored(id))[0]!.sets).toHaveLength(1); // nada mudou
  });

  it("só quem treinou edita: outra pessoa não encontra o treino", async () => {
    const id = await log(ANA);
    expect(await edit(BIA, id, [exercise({ sets: [{ reps: 1 }] })])).toBe(false);
    expect((await stored(id))[0]!.sets).toHaveLength(1);
    expect((await stored(id))[0]!.sets[0]).toMatchObject({ reps: 10 });
  });

  it("um treino que não existe devolve falso", async () => {
    expect(await edit(ANA, randomUUID(), [exercise()])).toBe(false);
  });

  it("um treino por tempo não se edita", async () => {
    const tabata = { config: { kind: "interval", prepare_s: 10, work_s: 20, rest_s: 10, rounds: 8 }, result: { completed: true, work_s: 160, rounds: 8 } };
    const id = await log(ANA, [], { timer: tabata });
    expect((await admin("select timer from workout_logs where id = $1", [id]))[0]!.timer).toBeTruthy();
    expect(await edit(ANA, id, [exercise()])).toBe(false);
    expect(await stored(id)).toEqual([]);
  });

  it("sem sessão, nada", async () => {
    await expect(h.as(null, "select edit_workout_log($1, '[]'::jsonb)", [randomUUID()])).rejects.toThrow(/permission denied/);
  });

  it("continua sem poder mudar a tabela direto, nem o dia, a duração ou o nome", async () => {
    const id = await log(ANA);
    await expect(h.as(ANA, "update workout_logs set seconds = 1 where id = $1", [id])).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "update workout_logs set exercises = '[]'::jsonb where id = $1", [id])).rejects.toThrow(/permission denied/);
  });

  it("a edição sobe a versão dos dados só de quem treinou", async () => {
    const version = async (user: string) => Number(await value<string>(user, "select my_data_version()"));
    const id = await log(ANA);
    const [ana, bia] = [await version(ANA), await version(BIA)];
    await edit(ANA, id, [exercise({ sets: [{ reps: 3 }] })]);
    expect(await version(ANA)).toBeGreaterThan(ana);
    expect(await version(BIA)).toBe(bia);
  });

  it("os dias ativos e o hábito não mudam com a edição", async () => {
    const id = await log(ANA);
    const days = async () => (await admin("select count(*)::int n from activity_days where user_id = $1", [ANA]))[0]!.n;
    const before = await days();
    await edit(ANA, id, [exercise({ sets: [{ reps: 9 }] })]);
    expect(await days()).toBe(before);
  });
});
