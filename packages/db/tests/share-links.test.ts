import { randomUUID, createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

let h: Awaited<ReturnType<typeof createDatabase>>;
let home = "";
let biaHome = "";
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const one = async <T>(user: string | null, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const fails = (user: string | null, sql: string, params: unknown[] = []) =>
  rows(user, sql, params).then(() => undefined, (error: Error) => error.message);
const link = (user: string, space: string, token: string, over: Record<string, unknown> = {}) => {
  const v = { list: "market", can_edit: false, days: 7, ...over };
  return fails(user, "insert into list_links (owner_id, space_id, list, token_hash, can_edit, expires_at) values ($1,$2,$3,$4,$5, now() + ($6 || ' days')::interval)",
    [user, space, v.list, hash(token), v.can_edit, String(v.days)]);
};
const item = (user: string, space: string, title: string, over: { visibility?: string; list?: string } = {}) =>
  rows(user, "insert into items (space_id, owner_id, kind, visibility, title, data) values ($1,$2,'list_item',$3,$4,$5)",
    [space, user, over.visibility ?? "private", title, JSON.stringify({ list: over.list ?? "market", quantity: "2" })]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
  home = await one<string>(ANA, "select id from spaces where kind = 'personal'");
  biaHome = await one<string>(BIA, "select id from spaces where kind = 'personal'");
  await item(ANA, home, "Leite");
  await item(ANA, home, "Pão");
  await item(ANA, home, "Sabão", { list: "house" });
});

describe("lista por link", () => {
  it("só guarda o hash e abre a lista certa sem conta", async () => {
    expect(await link(ANA, home, "token-da-ana")).toBeUndefined();
    const view = await one<{ list: string; can_edit: boolean; items: { title: string; quantity: string }[] }>(null, "select shared_list_view($1)", [hash("token-da-ana")]);
    expect(view.list).toBe("market");
    expect(view.can_edit).toBe(false);
    expect(view.items.map((i) => i.title).sort()).toEqual(["Leite", "Pão"]);
    expect(view.items[0]!.quantity).toBe("2");
    expect(await one(null, "select shared_list_view($1)", ["errado"])).toBeNull();
    expect(await one(null, "select shared_list_view($1)", [hash("token-da-ana").toUpperCase()])).toBeNull();
  });

  it("anônimo não lê nem escreve nas tabelas", async () => {
    await expect(h.as(null, "select * from list_links")).rejects.toThrow(/permission denied/);
    await expect(h.as(null, "select * from items")).rejects.toThrow(/permission denied/);
    await expect(h.as(null, "update items set done_at = now()")).rejects.toThrow(/permission denied/);
  });

  it("sem permissão de editar, marcar não faz nada; com ela, marca só itens da lista", async () => {
    const leite = await one<string>(ANA, "select id from items where title = 'Leite'");
    const sabao = await one<string>(ANA, "select id from items where title = 'Sabão'");
    expect(await one(null, "select shared_list_toggle($1,$2,true)", [hash("token-da-ana"), leite])).toBe(false);
    expect(await link(ANA, home, "token-editor", { can_edit: true })).toBeUndefined();
    expect(await one(null, "select shared_list_toggle($1,$2,true)", [hash("token-editor"), leite])).toBe(true);
    expect(await one(ANA, "select done_at is not null from items where id = $1", [leite])).toBe(true);
    // Item de outra lista do mesmo espaço fica fora do alcance do link.
    expect(await one(null, "select shared_list_toggle($1,$2,true)", [hash("token-editor"), sabao])).toBe(false);
    expect(await one(ANA, "select done_at is null from items where id = $1", [sabao])).toBe(true);
    expect(await one(null, "select shared_list_toggle($1,$2,false)", [hash("token-editor"), leite])).toBe(true);
    expect(await one(ANA, "select done_at is null from items where id = $1", [leite])).toBe(true);
  });

  it("revogado e vencido deixam de abrir", async () => {
    expect(await link(ANA, home, "token-vencido")).toBeUndefined();
    await h.db.query("update list_links set expires_at = now() - interval '1 minute', created_at = now() - interval '2 days' where token_hash = $1", [hash("token-vencido")]);
    expect(await one(null, "select shared_list_view($1)", [hash("token-vencido")])).toBeNull();
    await rows(ANA, "update list_links set revoked_at = now() where token_hash = $1", [hash("token-da-ana")]);
    expect(await one(null, "select shared_list_view($1)", [hash("token-da-ana")])).toBeNull();
  });

  it("recusa validade acima de 31 dias, hash fora do formato e espaço de outra pessoa", async () => {
    expect(await link(ANA, home, "longo", { days: 40 })).toMatch(/check/);
    expect(await link(ANA, home, "ok", { list: "não é lista" })).toMatch(/check/);
    expect(await fails(ANA, "insert into list_links (owner_id, space_id, list, token_hash, expires_at) values ($1,$2,'market','curto', now() + interval '1 day')", [ANA, home])).toMatch(/check/);
    expect(await link(ANA, biaHome, "intruso")).toMatch(/row-level security/);
  });

  it("item privado de outra pessoa no mesmo espaço não aparece pelo link", async () => {
    await h.db.query("insert into space_members (space_id, user_id, display_name, role) values ($1,$2,'Bia','member')", [home, BIA]);
    await h.db.query("insert into items (space_id, owner_id, kind, visibility, title, data) values ($1,$2,'list_item','private','Segredo da Bia','{\"list\":\"market\"}')", [home, BIA]);
    await h.db.query("insert into items (space_id, owner_id, kind, visibility, title, data) values ($1,$2,'list_item','shared','Aberto da Bia','{\"list\":\"market\"}')", [home, BIA]);
    await rows(ANA, "update list_links set revoked_at = null where token_hash = $1", [hash("token-da-ana")]);
    const titles = (await one<{ items: { title: string }[] }>(null, "select shared_list_view($1)", [hash("token-da-ana")])).items.map((i) => i.title);
    expect(titles).toContain("Aberto da Bia");
    expect(titles).not.toContain("Segredo da Bia");
  });

  it("outra pessoa não vê nem apaga os links, e há limite de 10 ativos", async () => {
    expect(await rows(BIA, "select * from list_links")).toHaveLength(0);
    expect(await rows(BIA, "delete from list_links returning id")).toHaveLength(0);
    for (let i = 0; i < 20; i++) {
      const r = await link(ANA, home, `lote-${i}-${randomUUID()}`);
      if (r) {
        expect(r).toMatch(/too_many_links/);
        return;
      }
    }
    throw new Error("o limite não apareceu");
  });
});

describe("assinatura do calendário", () => {
  it("entrega só o que é da própria pessoa e tem data", async () => {
    await rows(ANA, "insert into items (space_id, owner_id, kind, title, due_at) values ($1,$2,'task','Dentista', now() + interval '2 days')", [home, ANA]);
    await rows(ANA, "insert into items (space_id, owner_id, kind, title) values ($1,$2,'task','Sem data')", [home, ANA]);
    await rows(BIA, "insert into items (space_id, owner_id, kind, title, due_at) values ($1,$2,'task','Da Bia', now() + interval '2 days')", [biaHome, BIA]);
    await rows(ANA, "insert into calendar_feeds (owner_id, token_hash) values ($1,$2)", [ANA, hash("cal-ana")]);
    const events = await one<{ title: string }[]>(null, "select calendar_feed_events($1)", [hash("cal-ana")]);
    expect(events.map((e) => e.title)).toEqual(["Dentista"]);
    expect(await one(null, "select calendar_feed_events($1)", ["nada"])).toBeNull();
  });

  it("revogar fecha a assinatura e há limite de 3 ativas", async () => {
    await rows(ANA, "update calendar_feeds set revoked_at = now()");
    expect(await one(null, "select calendar_feed_events($1)", [hash("cal-ana")])).toBeNull();
    for (const n of [1, 2, 3]) expect(await fails(ANA, "insert into calendar_feeds (owner_id, token_hash) values ($1,$2)", [ANA, hash(`c${n}`)])).toBeUndefined();
    expect(await fails(ANA, "insert into calendar_feeds (owner_id, token_hash) values ($1,$2)", [ANA, hash("c4")])).toMatch(/too_many_links/);
    expect(await rows(BIA, "select * from calendar_feeds")).toHaveLength(0);
  });

  it("sai junto com a conta", async () => {
    await h.as(ANA, "select delete_my_account()");
    expect((await h.db.query("select 1 from calendar_feeds where owner_id = $1", [ANA])).rows).toHaveLength(0);
    expect((await h.db.query("select 1 from list_links where owner_id = $1", [ANA])).rows).toHaveLength(0);
  });
});
