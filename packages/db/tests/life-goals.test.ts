import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const fails = (user: string, sql: string, params: unknown[] = []) =>
  rows(user, sql, params).then(() => undefined, (error: Error) => error.message);
let goal = "";
let anaTask = "";
let biaTask = "";

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
  const space = async (user: string) =>
    (await rows<{ id: string }>(user, "select id from spaces where kind = 'personal' and owner_id = $1", [user]))[0]!.id;
  const task = async (user: string) =>
    (await rows<{ id: string }>(user, "insert into items (space_id, owner_id, kind, title) values ($1,$2,'task','Tarefa') returning id", [await space(user), user]))[0]!.id;
  anaTask = await task(ANA);
  biaTask = await task(BIA);
});

describe("metas de vida", () => {
  it("cria uma meta com título, data e valor", async () => {
    goal = (await rows<{ id: string }>(ANA, "insert into life_goals (owner_id, title, why, target_day, money_target_cents) values ($1,'Viajar em julho','Descansar','2027-07-01',500000) returning id", [ANA]))[0]!.id;
    expect(goal).toBeTruthy();
    await rows(ANA, "update life_goals set money_saved_cents = 120000 where id = $1", [goal]);
    expect((await rows<{ s: string }>(ANA, "select money_saved_cents::text s from life_goals"))[0]!.s).toBe("120000");
  });

  it("recusa título vazio ou enorme, texto longo e valores fora da faixa", async () => {
    const add = (title: string, extra = "") => fails(ANA, `insert into life_goals (owner_id, title ${extra ? ", " + extra.split("=")[0] : ""}) values ($1, $2 ${extra ? ", " + extra.split("=")[1] : ""})`, [ANA, title]);
    expect(await add("   ")).toMatch(/check/);
    expect(await add("x".repeat(101))).toMatch(/check/);
    expect(await add("ok", "why='" + "y".repeat(301) + "'")).toMatch(/check/);
    expect(await add("ok", "money_target_cents=0")).toMatch(/check/);
    expect(await add("ok", "target_day='1999-01-01'")).toMatch(/check/);
    expect(await fails(ANA, "update life_goals set money_saved_cents = -1")).toMatch(/check/);
  });

  it("liga tarefas próprias, uma vez só, e recusa a de outra pessoa", async () => {
    expect(await fails(ANA, "insert into life_goal_items (goal_id, item_id) values ($1,$2)", [goal, anaTask])).toBeUndefined();
    expect(await fails(ANA, "insert into life_goal_items (goal_id, item_id) values ($1,$2)", [goal, anaTask])).toMatch(/duplicate key/);
    expect(await fails(ANA, "insert into life_goal_items (goal_id, item_id) values ($1,$2)", [goal, biaTask])).toMatch(/row-level security/);
  });

  it("é só da própria pessoa", async () => {
    expect(await rows(BIA, "select * from life_goals")).toHaveLength(0);
    expect(await rows(BIA, "select * from life_goal_items")).toHaveLength(0);
    expect(await fails(BIA, "insert into life_goal_items (goal_id, item_id) values ($1,$2)", [goal, biaTask])).toMatch(/row-level security/);
    expect(await rows(BIA, "update life_goals set title = 'x' where id = $1 returning id", [goal])).toHaveLength(0);
    expect(await rows(BIA, "delete from life_goals where id = $1 returning id", [goal])).toHaveLength(0);
    await expect(h.as(null, "select * from life_goals")).rejects.toThrow(/permission denied/);
  });

  it("limita a 30 metas por pessoa", async () => {
    for (let i = 0; i < 30; i++) await rows(BIA, "insert into life_goals (owner_id, title) values ($1,$2)", [BIA, `Meta ${i}`]);
    expect(await fails(BIA, "insert into life_goals (owner_id, title) values ($1,'Meta 31')", [BIA])).toMatch(/limite de metas/);
  });

  it("apagar a tarefa solta a ligação, e apagar a meta leva as ligações", async () => {
    await h.db.query("delete from items where id = $1", [anaTask]);
    expect((await h.db.query("select 1 from life_goal_items where goal_id = $1", [goal])).rows).toHaveLength(0);
    await rows(ANA, "delete from life_goals where id = $1", [goal]);
    expect(await rows(ANA, "select * from life_goals")).toHaveLength(0);
  });
});
