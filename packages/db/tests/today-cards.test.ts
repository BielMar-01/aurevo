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

const hide = (user: string, target: string, cards: string[]) =>
  h.as<{ id: string }>(user, "update profiles set hidden_today=$2 where id=$1 returning id", [target, cards]);
const hidden = async (user: string) =>
  (await h.as<{ hidden_today: string[] }>(user, "select hidden_today from profiles where id=$1", [user]))
    .rows[0]!.hidden_today;

describe("o que aparece em Hoje", () => {
  it("começa mostrando tudo e cada pessoa muda só a sua escolha", async () => {
    expect(await hidden(ANA)).toEqual([]);
    await hide(ANA, ANA, ["money", "bills"]);
    expect(await hidden(ANA)).toEqual(["money", "bills"]);
    expect((await hide(BIA, ANA, [])).rows).toEqual([]);
    expect(await hidden(ANA)).toEqual(["money", "bills"]);
    expect(await hidden(BIA)).toEqual([]);
  });

  it("só aceita blocos que existem, e continua sem deixar virar administrador", async () => {
    await expect(hide(ANA, ANA, ["saldo"])).rejects.toThrow(/check constraint/);
    await expect(h.as(ANA, "update profiles set is_admin = true where id=$1", [ANA])).rejects.toThrow(
      /permission denied/,
    );
  });
});
