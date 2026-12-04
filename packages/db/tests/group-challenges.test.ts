import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const id = (n: number) => `00000000-0000-0000-0000-0000000002${String(n).padStart(2, "0")}`;
const [ANA, BIA, CAIO] = [id(1), id(2), id(3)];

let h: Awaited<ReturnType<typeof createDatabase>>;
let group = "";
let other = "";
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const fails = (user: string, sql: string, params: unknown[] = []) =>
  rows(user, sql, params).then(() => undefined, (error: Error) => error.message);
const challenge = (user: string, space: string, over: Record<string, unknown> = {}) => {
  const v = { title: "30 dias de corrida", metric: "workouts", target: 12, start: "2026-12-01", end: "2026-12-30", ...over };
  return fails(user, "insert into group_challenges (space_id, created_by, title, metric, target, start_day, end_day) values ($1,$2,$3,$4,$5,$6,$7)",
    [space, user, v.title, v.metric, v.target, v.start, v.end]);
};

beforeAll(async () => {
  h = await createDatabase();
  for (const [uid, name] of [[ANA, "Ana"], [BIA, "Bia"], [CAIO, "Caio"]] as const) await h.createUser(uid, name);
  group = await value<string>(ANA, "select create_group('Turma')");
  other = await value<string>(CAIO, "select create_group('Outra turma')");
  const code = await value<string>(ANA, "select create_invite($1)", [group]);
  await rows(BIA, "select accept_invite($1)", [code]);
});

describe("desafios de grupo", () => {
  it("só o dono do grupo cria, e quem é do grupo vê", async () => {
    expect(await challenge(ANA, group)).toBeUndefined();
    expect(await challenge(BIA, group)).toMatch(/row-level security/);
    expect(await rows(BIA, "select * from group_challenges")).toHaveLength(1);
    expect(await rows(CAIO, "select * from group_challenges")).toHaveLength(0);
    // Ana não pode criar em grupo alheio nem se passar por outra pessoa.
    expect(await challenge(ANA, other)).toMatch(/row-level security/);
    expect(await fails(ANA, "insert into group_challenges (space_id, created_by, title, metric, target, start_day, end_day) values ($1,$2,'Oi também','workouts',5,'2026-12-01','2026-12-10')", [group, BIA])).toMatch(/row-level security/);
  });

  it("recusa título, tipo, meta e período fora da regra", async () => {
    expect(await challenge(ANA, group, { title: "a" })).toMatch(/check/);
    expect(await challenge(ANA, group, { title: "x".repeat(61) })).toMatch(/check/);
    expect(await challenge(ANA, group, { metric: "calorias" })).toMatch(/check/);
    expect(await challenge(ANA, group, { target: 0 })).toMatch(/check/);
    expect(await challenge(ANA, group, { target: 201 })).toMatch(/check/);
    expect(await challenge(ANA, group, { start: "2026-12-10", end: "2026-12-01" })).toMatch(/check/);
    expect(await challenge(ANA, group, { start: "2026-12-01", end: "2027-02-01" })).toMatch(/check/);
  });

  it("não aceita desafio em espaço que não é grupo e muda só apagando", async () => {
    const personal = await value<string>(ANA, "select id from spaces where kind = 'personal'");
    expect(await challenge(ANA, personal)).toMatch(/row-level security/);
    expect(await fails(ANA, "update group_challenges set target = 1")).toMatch(/permission denied/);
    expect(await rows(BIA, "delete from group_challenges returning id")).toHaveLength(0);
    await expect(h.as(null, "select * from group_challenges")).rejects.toThrow(/permission denied/);
  });

  it("limita a 10 por grupo e apaga junto com o grupo", async () => {
    for (let i = 0; i < 9; i++) expect(await challenge(ANA, group, { title: `Desafio ${i}` })).toBeUndefined();
    expect(await challenge(ANA, group, { title: "Desafio extra" })).toMatch(/too_many_challenges/);
    await rows(ANA, "select delete_group($1)", [group]);
    expect((await h.db.query("select 1 from group_challenges where space_id = $1", [group])).rows).toHaveLength(0);
  });
});

describe("pausa de hábito no resumo do grupo", () => {
  it("o resumo traz a pausa do hábito compartilhado", async () => {
    const g = await value<string>(ANA, "select create_group('Pausas')");
    const space = await value<string>(ANA, "select id from spaces where kind = 'personal'");
    const item = randomUUID();
    await rows(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'habit','private','Corrida',$4)",
      [item, space, ANA, JSON.stringify({ pause: { from: "2026-12-01", to: "2026-12-10" } })]);
    await rows(ANA, "insert into group_habits (space_id, user_id, item_id) values ($1,$2,$3)", [g, ANA, item]);
    const feed = await value<{ members: Array<{ habits: Array<{ pause: { from: string; to: string } | null }> }> }>(ANA, "select group_feed($1)", [g]);
    expect(feed.members[0]!.habits[0]!.pause).toEqual({ from: "2026-12-01", to: "2026-12-10" });
  });
});
