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
  fails(user, "insert into body_measures (owner_id, day, kind, value_x10) values ($1,$3,$2,$4)", [user, kind, day, value]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

describe("medidas do corpo", () => {
  it("guarda uma medida por tipo e dia, e a mesma data não duplica", async () => {
    expect(await add(ANA, "weight", "2026-12-01", 725)).toBeUndefined();
    expect(await add(ANA, "weight", "2026-12-01", 720)).toMatch(/duplicate key|body_measures_pkey/);
    expect(await add(ANA, "waist", "2026-12-01", 855)).toBeUndefined();
    await rows(ANA, "update body_measures set value_x10 = 718 where kind = 'weight' and day = '2026-12-01'");
    expect((await rows<{ value_x10: number }>(ANA, "select value_x10 from body_measures where kind = 'weight'"))[0]!.value_x10).toBe(718);
  });

  it("recusa tipo desconhecido, valor fora da faixa e data absurda", async () => {
    expect(await add(ANA, "mood", "2026-12-02", 100)).toMatch(/check/);
    expect(await add(ANA, "weight", "2026-12-02", 0)).toMatch(/check/);
    expect(await add(ANA, "weight", "2026-12-02", 10001)).toMatch(/check/);
    expect(await add(ANA, "weight", "1999-12-31", 700)).toMatch(/check/);
    expect(await add(ANA, "weight", "2100-01-02", 700)).toMatch(/check/);
  });

  it("é só da própria pessoa: ninguém lê, grava, muda nem apaga a medida de outra", async () => {
    expect(await rows(BIA, "select * from body_measures")).toHaveLength(0);
    expect(await add(BIA, "weight", "2026-12-03", 640)).toBeUndefined();
    expect(await fails(BIA, "insert into body_measures (owner_id, day, kind, value_x10) values ($1,'2026-12-04','weight',700)", [ANA]))
      .toMatch(/row-level security/);
    expect(await rows(BIA, "update body_measures set value_x10 = 1 where owner_id = $1 returning day", [ANA])).toHaveLength(0);
    expect(await rows(BIA, "delete from body_measures where owner_id = $1 returning day", [ANA])).toHaveLength(0);
    expect((await rows(ANA, "select * from body_measures")).length).toBe(2);
    await expect(h.as(null, "select * from body_measures")).rejects.toThrow(/permission denied/);
  });

  it("só o valor muda depois de gravado, e a pessoa apaga a própria medida", async () => {
    expect(await fails(ANA, "update body_measures set day = '2026-01-01' where kind = 'waist'")).toMatch(/permission denied/);
    expect(await fails(ANA, "update body_measures set kind = 'hip' where kind = 'waist'")).toMatch(/permission denied/);
    expect(await rows(ANA, "delete from body_measures where kind = 'waist' returning day")).toHaveLength(1);
  });

  it("sai junto quando a conta é apagada", async () => {
    await h.as(BIA, "select delete_my_account()");
    expect((await h.db.query("select 1 from body_measures where owner_id = $1", [BIA])).rows).toHaveLength(0);
  });
});
