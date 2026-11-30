import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

const mine = async (user: string) =>
  (await h.as<{ user_id: string; free_horizon: string; safety_margin_cents: string }>(
    user, "select user_id, free_horizon, safety_margin_cents::text from money_settings")).rows;

describe("período do dinheiro livre", () => {
  it("quem só salvou a margem fica com 'até a próxima receita'", async () => {
    // Como a versão anterior do app grava.
    await h.as(ANA, "insert into money_settings (user_id, safety_margin_cents) values ($1, 100)", [ANA]);
    expect(await mine(ANA)).toEqual([{ user_id: ANA, free_horizon: "next_income", safety_margin_cents: "100" }]);
  });

  it("aceita as três escolhas, recusa outras e cada pessoa só mexe na sua", async () => {
    for (const choice of ["month_end", "30_days", "next_income"]) {
      await h.as(ANA, "update money_settings set free_horizon=$2 where user_id=$1", [ANA, choice]);
    }
    await expect(h.as(ANA, "update money_settings set free_horizon='ano' where user_id=$1", [ANA]))
      .rejects.toThrow(/check constraint/);
    const other = await h.as(BIA, "update money_settings set free_horizon='30_days' where user_id=$1 returning user_id", [ANA]);
    expect(other.rows).toEqual([]);
    expect(await mine(BIA)).toEqual([]);
  });
});
