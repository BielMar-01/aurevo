import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const fails = (user: string, sql: string, params: unknown[] = []) =>
  rows(user, sql, params).then(() => undefined, (error: Error) => error.message);
const add = (user: string, kind: string, day: string, value: number) =>
  fails(user, "insert into health_logs (owner_id, day, kind, value) values ($1,$3,$2,$4)", [user, kind, day, value]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

describe("saúde leve", () => {
  it("guarda um valor por tipo e dia", async () => {
    expect(await add(ANA, "water", "2026-12-01", 6)).toBeUndefined();
    expect(await add(ANA, "water", "2026-12-01", 7)).toMatch(/duplicate key|health_logs_pkey/);
    expect(await add(ANA, "sleep", "2026-12-01", 75)).toBeUndefined();
    expect(await add(ANA, "mood", "2026-12-01", 4)).toBeUndefined();
    await rows(ANA, "update health_logs set value = 8 where kind = 'water'");
    expect((await rows<{ value: number }>(ANA, "select value from health_logs where kind = 'water'"))[0]!.value).toBe(8);
  });

  it("recusa tipo desconhecido, valor fora da faixa de cada tipo e data absurda", async () => {
    expect(await add(ANA, "steps", "2026-12-02", 5)).toMatch(/check/);
    expect(await add(ANA, "water", "2026-12-02", 41)).toMatch(/check/);
    expect(await add(ANA, "water", "2026-12-02", -1)).toMatch(/check/);
    expect(await add(ANA, "sleep", "2026-12-02", 4)).toMatch(/check/);
    expect(await add(ANA, "sleep", "2026-12-02", 241)).toMatch(/check/);
    expect(await add(ANA, "mood", "2026-12-02", 0)).toMatch(/check/);
    expect(await add(ANA, "mood", "2026-12-02", 6)).toMatch(/check/);
    expect(await add(ANA, "water", "1999-12-31", 3)).toMatch(/check/);
  });

  it("é só da própria pessoa", async () => {
    expect(await rows(BIA, "select * from health_logs")).toHaveLength(0);
    expect(await add(BIA, "water", "2026-12-03", 5)).toBeUndefined();
    expect(await fails(BIA, "insert into health_logs (owner_id, day, kind, value) values ($1,'2026-12-04','water',3)", [ANA]))
      .toMatch(/row-level security/);
    expect(await rows(BIA, "update health_logs set value = 1 where owner_id = $1 returning day", [ANA])).toHaveLength(0);
    expect(await rows(BIA, "delete from health_logs where owner_id = $1 returning day", [ANA])).toHaveLength(0);
    expect((await rows(ANA, "select * from health_logs")).length).toBe(3);
    await expect(h.as(null, "select * from health_logs")).rejects.toThrow(/permission denied/);
  });

  it("só o valor muda depois de gravado", async () => {
    expect(await fails(ANA, "update health_logs set day = '2026-01-01' where kind = 'mood'")).toMatch(/permission denied/);
    expect(await rows(ANA, "delete from health_logs where kind = 'mood' returning day")).toHaveLength(1);
  });

  it("sai junto quando a conta é apagada", async () => {
    await h.as(BIA, "select delete_my_account()");
    expect((await h.db.query("select 1 from health_logs where owner_id = $1", [BIA])).rows).toHaveLength(0);
  });
});
