import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const CAIO = "00000000-0000-0000-0000-00000000000c";

let h: Awaited<ReturnType<typeof createDatabase>>;
const avatarOf = async (me: string, of: string) =>
  (await h.as<{ p: string | null }>(me, "select partner_avatar_path($1) as p", [of])).rows[0]?.p ?? null;

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"], [CAIO, "Caio"]] as const) {
    await h.createUser(id, name);
    await h.db.query("update profiles set avatar_path = $2 where id = $1", [id, `${id}/avatar-1.jpg`]);
  }
});

describe("foto do perfil no Casal (RN-217)", () => {
  it("sem Casal em comum, ninguém vê a foto do outro", async () => {
    expect(await avatarOf(ANA, BIA)).toBeNull();
  });

  it("depois de entrar no mesmo Casal, os dois veem a foto um do outro", async () => {
    const space = (await h.as<{ s: string }>(ANA, "select create_couple_space() as s")).rows[0]!.s;
    const code = (await h.as<{ c: string }>(ANA, "select create_invite($1) as c", [space])).rows[0]!.c;
    await h.as(BIA, "select accept_invite($1)", [code]);
    expect(await avatarOf(ANA, BIA)).toBe(`${BIA}/avatar-1.jpg`);
    expect(await avatarOf(BIA, ANA)).toBe(`${ANA}/avatar-1.jpg`);
  });

  it("quem está fora do Casal continua sem ver", async () => {
    expect(await avatarOf(CAIO, ANA)).toBeNull();
    expect(await avatarOf(ANA, CAIO)).toBeNull();
  });

  it("quem sai do Casal deixa de ver e de ser visto", async () => {
    await h.db.query("update space_members set left_at = now() where user_id = $1", [BIA]);
    expect(await avatarOf(ANA, BIA)).toBeNull();
    expect(await avatarOf(BIA, ANA)).toBeNull();
  });

  it("a própria foto não passa por esta função (tem rota própria)", async () => {
    expect(await avatarOf(ANA, ANA)).toBeNull();
  });
});
