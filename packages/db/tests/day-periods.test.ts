import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const home: Record<string, string> = {};
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const fails = (user: string, sql: string, params: unknown[] = []) =>
  rows(user, sql, params).then(
    () => undefined,
    (error: Error) => error.message,
  );
const insert = (user: string, kind: string, data: object) =>
  rows(user, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,$4,'private','x',$5) returning id",
    [randomUUID(), home[user], user, kind, JSON.stringify(data)]);

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"]] as const) {
    await h.createUser(id, name);
    home[id] = (await rows<{ id: string }>(id, "select id from spaces where kind = 'personal'"))[0]!.id;
  }
});

describe("períodos do dia", () => {
  it("a configuração nasce desligada e só a própria pessoa muda", async () => {
    expect((await rows<{ day_periods: boolean }>(ANA, "select day_periods from profiles"))[0]!.day_periods).toBe(false);
    await rows(ANA, "update profiles set day_periods = true where id = $1", [ANA]);
    expect((await rows<{ day_periods: boolean }>(ANA, "select day_periods from profiles"))[0]!.day_periods).toBe(true);
    // A de outra pessoa não é alcançada: nenhuma linha muda e a leitura não a mostra.
    expect(await rows(ANA, "update profiles set day_periods = false where id = $1 returning id", [BIA])).toHaveLength(0);
    expect((await rows<{ day_periods: boolean }>(BIA, "select day_periods from profiles"))[0]!.day_periods).toBe(false);
  });

  it("tarefa e hábito aceitam os três períodos", async () => {
    for (const period of ["morning", "afternoon", "evening"]) {
      expect(await insert(ANA, "task", { period })).toHaveLength(1);
      expect(await insert(ANA, "habit", { period })).toHaveLength(1);
    }
  });

  it("recusa período desconhecido e período fora de tarefa e hábito", async () => {
    expect(await fails(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'task','private','x',$4)",
      [randomUUID(), home[ANA], ANA, JSON.stringify({ period: "night" })])).toMatch(/item_period_is_valid/);
    expect(await fails(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'habit','private','x',$4)",
      [randomUUID(), home[ANA], ANA, JSON.stringify({ period: "" })])).toMatch(/item_period_is_valid/);
    expect(await fails(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'list_item','private','x',$4)",
      [randomUUID(), home[ANA], ANA, JSON.stringify({ list: "market", period: "morning" })])).toBeDefined();
  });

  it("o período não atrapalha a repetição nem a meta do hábito", async () => {
    expect(await insert(ANA, "habit", { period: "morning", times_per_week: 3 })).toHaveLength(1);
    expect(await insert(ANA, "habit", { period: "evening", weekdays: [1, 3] })).toHaveLength(1);
    const id = randomUUID();
    await rows(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title, due_at, data) values ($1,$2,$3,'task','private','x',now(),$4)",
      [id, home[ANA], ANA, JSON.stringify({ period: "morning", repeat: "daily" })]);
    expect(await rows(ANA, "update items set data = data || '{\"period\":\"evening\"}' where id = $1 returning id", [id])).toHaveLength(1);
  });
});
