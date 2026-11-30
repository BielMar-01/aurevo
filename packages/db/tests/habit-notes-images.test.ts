import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
let couple: string;

const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const value = async <T>(user: string | null, sql: string, params: unknown[] = []) =>
  Object.values((await h.as<Record<string, T>>(user, sql, params)).rows[0] ?? {})[0] as T;
const today = async () =>
  (await admin<{ d: string }>("select (now() at time zone 'America/Sao_Paulo')::date::text d"))[0]!.d;
const personal = async (user: string) =>
  (await admin<{ id: string }>("select id from spaces where owner_id=$1 and kind='personal'", [user]))[0]!.id;
async function habit(user: string, data: object = {}, space?: string) {
  const id = randomUUID();
  await h.as(user,
    "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'habit',$4,'Ler',$5)",
    [id, space ?? (await personal(user)), user, space ? "shared" : "private", JSON.stringify(data)]);
  return id;
}
const set = async (user: string, id: string, amount: number, note?: string | null) =>
  value<boolean>(user, "select set_habit_amount($1,$2,$3,$4)", [id, await today(), amount, note ?? null]);
const notesSeen = async (user: string) =>
  (await h.as<{ note: string }>(user, "select note from habit_notes order by note")).rows.map((r) => r.note);
const image = (user: string, id: string, to: string | null) =>
  value<boolean>(user, "select set_item_image($1,$2)", [id, to]);
const imageOf = async (id: string) =>
  (await admin<{ i: string | null }>("select data->>'image' i from items where id=$1", [id]))[0]!.i;
const photo = (owner: string, item: string) => `photo:${owner}/${item}/123.jpg`;

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"]] as const) await h.createUser(id, name);
  couple = await value<string>(ANA, "select create_couple_space()");
  const code = await value<string>(ANA, "select create_invite($1,$2)", [couple, "member"]);
  await h.as(BIA, "select accept_invite($1)", [code]);
});

beforeEach(async () => {
  for (const table of ["habit_checks", "habit_notes", "items"]) await admin(`delete from ${table}`);
});

describe("anotações", () => {
  it("só quem escreveu lê, mesmo num hábito compartilhado", async () => {
    const id = await habit(ANA, {}, couple);
    await set(ANA, id, 1, "  capítulo 1  ");
    await set(BIA, id, 1, "capítulo da Bia");
    expect(await notesSeen(ANA)).toEqual(["capítulo 1"]);
    expect(await notesSeen(BIA)).toEqual(["capítulo da Bia"]);
    expect((await h.as(BIA, "select user_id from habit_checks")).rows).toHaveLength(2);
    await expect(h.as(BIA, "insert into habit_notes values ($1,$2,$3,'x')", [id, await today(), BIA])).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "update habit_notes set note='x'")).rejects.toThrow(/permission denied/);
  });

  it("sem anotação mantém; texto vazio apaga; desmarcar leva junto", async () => {
    const id = await habit(ANA);
    await set(ANA, id, 1, "um");
    await set(ANA, id, 3);
    expect(await notesSeen(ANA)).toEqual(["um"]);
    await set(ANA, id, 3, "");
    expect(await notesSeen(ANA)).toEqual([]);
    await set(ANA, id, 3, "de novo");
    await h.as(ANA, "delete from habit_checks where item_id=$1", [id]);
    expect(await admin("select 1 from habit_notes")).toHaveLength(0);
  });

  it("recusa anotação longa sem gravar o dia, e não anota no hábito dos outros", async () => {
    const id = await habit(ANA);
    await expect(set(ANA, id, 1, "x".repeat(201))).rejects.toThrow(/check constraint/);
    expect(await admin("select 1 from habit_checks")).toHaveLength(0);
    expect(await set(BIA, id, 1, "intrusa")).toBe(false);
    expect(await admin("select 1 from habit_notes")).toHaveLength(0);
  });

  it("a chamada da versão anterior, sem anotação, continua funcionando", async () => {
    const id = await habit(ANA);
    expect(await value(ANA, "select set_habit_amount(p_item => $1, p_day => $2, p_amount => 2)", [id, await today()])).toBe(true);
  });
});

describe("imagem", () => {
  it("aceita só ilustração da galeria ou foto no formato certo", async () => {
    await expect(habit(ANA, { image: "art:book" })).resolves.toBeDefined();
    for (const bad of ["art:", "art:Livro", "https://exemplo.dev/x.jpg", "photo:../x.jpg", "photo:a/b/c.png", 5]) {
      await expect(habit(ANA, { image: bad }), String(bad)).rejects.toThrow(/check constraint/);
    }
  });

  it("quem compartilha troca a ilustração; foto só de quem criou, e na pasta daquele item", async () => {
    const id = await habit(ANA, {}, couple);
    const other = await habit(ANA, {}, couple);
    expect(await image(BIA, id, "art:water")).toBe(true);
    expect(await image(BIA, id, photo(BIA, id))).toBe(false);
    expect(await image(ANA, id, photo(ANA, other))).toBe(false);
    expect(await image(ANA, id, photo(BIA, id))).toBe(false);
    expect(await image(ANA, id, photo(ANA, id))).toBe(true);
    expect(await image(BIA, id, "art:water")).toBe(false);
    expect(await image(BIA, id, null)).toBe(false);
    expect(await imageOf(id)).toBe(photo(ANA, id));
    expect(await image(ANA, id, null)).toBe(true);
    expect(await imageOf(id)).toBeNull();
  });

  it("não alcança item privado dos outros nem quem não tem conta", async () => {
    const id = await habit(ANA);
    expect(await image(BIA, id, "art:book")).toBe(false);
    await expect(image(null as unknown as string, id, "art:book")).rejects.toThrow(/permission denied/);
  });

  it("excluir a conta tira a foto do hábito que fica e as anotações", async () => {
    await h.createUser("00000000-0000-0000-0000-00000000000d", "Dani");
    const dani = "00000000-0000-0000-0000-00000000000d";
    const family = await value<string>(BIA, "select create_family_space()");
    const code = await value<string>(BIA, "select create_invite($1,'member')", [family]);
    await h.as(dani, "select accept_invite($1)", [code]);
    const id = await habit(dani, {}, family);
    await image(dani, id, photo(dani, id));
    await set(dani, id, 1, "minha");
    await h.as(dani, "select delete_my_account()");
    expect(await imageOf(id)).toBeNull();
    expect(await admin("select 1 from habit_notes")).toHaveLength(0);
  });
});
