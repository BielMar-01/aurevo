import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;

const profile = async (user: string) =>
  (await h.as<{ welcomed_at: string | null; checklist_hidden: boolean }>(user, "select welcomed_at, checklist_hidden from profiles where id=$1", [user])).rows[0]!;

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

describe("recepção", () => {
  it("quem chega agora ainda não foi recebido e vê os primeiros passos", async () => {
    expect(await profile(ANA)).toEqual({ welcomed_at: null, checklist_hidden: false });
  });

  it("cada pessoa muda só a própria recepção, e escolhe os blocos de Hoje junto", async () => {
    const saved = await h.as(ANA, "update profiles set welcomed_at = now(), hidden_today = $2 where id=$1 returning id", [ANA, ["money", "bills"]]);
    expect(saved.rows).toHaveLength(1);
    expect((await profile(ANA)).welcomed_at).not.toBeNull();
    expect((await h.as(BIA, "update profiles set welcomed_at = now() where id=$1 returning id", [ANA])).rows).toEqual([]);
    expect((await profile(BIA)).welcomed_at).toBeNull();
  });

  it("dá para dispensar os primeiros passos, e continua sem poder virar administrador", async () => {
    await h.as(BIA, "update profiles set checklist_hidden = true where id=$1", [BIA]);
    expect((await profile(BIA)).checklist_hidden).toBe(true);
    await expect(h.as(BIA, "update profiles set is_admin = true where id=$1", [BIA])).rejects.toThrow(/permission denied/);
  });

});
