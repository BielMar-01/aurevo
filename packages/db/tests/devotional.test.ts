import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

describe("devocional: liga e desliga", () => {
  it("nasce desligado", async () => {
    expect(await rows(ANA, "select devotional from profiles where id = $1", [ANA])).toEqual([{ devotional: false }]);
  });

  it("cada pessoa liga e desliga o seu, sem mexer no de outra", async () => {
    expect(await rows(ANA, "update profiles set devotional = true where id = $1 returning devotional", [ANA])).toEqual([{ devotional: true }]);
    expect(await rows(ANA, "update profiles set devotional = true where id = $1 returning id", [BIA])).toEqual([]);
    expect(await rows(BIA, "select devotional from profiles where id = $1", [BIA])).toEqual([{ devotional: false }]);
    expect(await rows(ANA, "update profiles set devotional = false where id = $1 returning devotional", [ANA])).toEqual([{ devotional: false }]);
  });

  it("sem sessão, nada", async () => {
    await expect(rows(null, "update profiles set devotional = true")).rejects.toThrow(/permission denied/);
  });
});
