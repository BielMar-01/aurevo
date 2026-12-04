import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const PLAN = "11111111-1111-4111-8111-111111111111";

let h: Awaited<ReturnType<typeof createDatabase>>;
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const fails = (user: string, sql: string, params: unknown[] = []) =>
  rows(user, sql, params).then(() => undefined, (error: Error) => error.message);
const add = (user: string, over: Partial<Record<string, unknown>> = {}) => {
  const v = { name: "Força", weeks: 4, start_day: "2026-12-07", slots: JSON.stringify({ 1: PLAN, 3: PLAN }), progress_pct: 5, ...over };
  return fails(user, "insert into workout_programs (owner_id, name, weeks, start_day, slots, progress_pct) values ($1,$2,$3,$4,$5::jsonb,$6)", [user, v.name, v.weeks, v.start_day, v.slots, v.progress_pct]);
};

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

describe("programas de treino", () => {
  it("cria um programa válido", async () => {
    expect(await add(ANA)).toBeUndefined();
    expect(await rows(ANA, "select * from workout_programs")).toHaveLength(1);
  });

  it("recusa nome vazio, semanas e aumento fora da faixa, e data absurda", async () => {
    expect(await add(ANA, { name: "  " })).toMatch(/check/);
    expect(await add(ANA, { name: "x".repeat(61) })).toMatch(/check/);
    expect(await add(ANA, { weeks: 0 })).toMatch(/check/);
    expect(await add(ANA, { weeks: 13 })).toMatch(/check/);
    expect(await add(ANA, { progress_pct: 11 })).toMatch(/check/);
    expect(await add(ANA, { progress_pct: -1 })).toMatch(/check/);
    expect(await add(ANA, { start_day: "1999-01-01" })).toMatch(/check/);
  });

  it("recusa dias e fichas mal formados", async () => {
    expect(await add(ANA, { slots: "{}" })).toMatch(/check/);
    expect(await add(ANA, { slots: JSON.stringify({ 7: PLAN }) })).toMatch(/check/);
    expect(await add(ANA, { slots: JSON.stringify({ 1: "não é uma ficha" }) })).toMatch(/check/);
    expect(await add(ANA, { slots: JSON.stringify({ 1: 5 }) })).toMatch(/check/);
    expect(await add(ANA, { slots: JSON.stringify([PLAN]) })).toMatch(/check/);
  });

  it("é só da própria pessoa e nada muda depois de criado", async () => {
    expect(await rows(BIA, "select * from workout_programs")).toHaveLength(0);
    expect(await fails(BIA, "insert into workout_programs (owner_id, name, weeks, start_day, slots) values ($1,'x',1,'2026-12-07',$2::jsonb)", [ANA, JSON.stringify({ 1: PLAN })])).toMatch(/row-level security/);
    expect(await rows(BIA, "delete from workout_programs returning id")).toHaveLength(0);
    expect(await fails(ANA, "update workout_programs set name = 'novo'")).toMatch(/permission denied/);
    await expect(h.as(null, "select * from workout_programs")).rejects.toThrow(/permission denied/);
  });

  it("limita a 10 programas por pessoa", async () => {
    for (let i = 0; i < 9; i++) expect(await add(BIA)).toBeUndefined();
    expect(await add(BIA)).toBeUndefined();
    expect(await add(BIA)).toMatch(/limite de programas/);
  });

  it("sai junto quando a conta é apagada", async () => {
    await h.as(BIA, "select delete_my_account()");
    expect((await h.db.query("select 1 from workout_programs where owner_id = $1", [BIA])).rows).toHaveLength(0);
  });
});
