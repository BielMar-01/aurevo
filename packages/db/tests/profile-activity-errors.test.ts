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
const day = async (plus = 0) =>
  (await admin<{ d: string }>("select ((now() at time zone 'America/Sao_Paulo')::date + $1::int)::text d", [plus]))[0]!.d;
const personal = async (user: string) =>
  (await admin<{ id: string }>("select id from spaces where owner_id=$1 and kind='personal'", [user]))[0]!.id;
const activeDays = async (user: string) =>
  (await h.as<{ day: string }>(user, "select day::text from activity_days order by day")).rows.map((r) => r.day);
async function item(user: string, kind: string, createdDaysAgo = 0) {
  const id = randomUUID();
  await h.as(user,
    `insert into items (id, space_id, owner_id, kind, visibility, title, created_at)
     values ($1,$2,$3,$4,'private','x', now() - make_interval(days => $5))`,
    [id, await personal(user), user, kind, createdDaysAgo]);
  return id;
}

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"]] as const) await h.createUser(id, name);
  couple = await value<string>(ANA, "select create_couple_space()");
  const code = await value<string>(ANA, "select create_invite($1,$2)", [couple, "member"]);
  await h.as(BIA, "select accept_invite($1)", [code]);
});

beforeEach(async () => {
  for (const table of ["app_errors", "habit_checks", "items", "activity_days"]) await admin(`delete from ${table}`);
});

describe("perfil", () => {
  it("trocar o nome muda também nos espaços", async () => {
    await h.as(ANA, "select update_my_name('  Ana Nova ')");
    const names = await admin<{ display_name: string }>("select display_name from space_members where user_id=$1", [ANA]);
    expect(new Set(names.map((n) => n.display_name))).toEqual(new Set(["Ana Nova"]));
    expect(await value(ANA, "select display_name from profiles where id=$1", [ANA])).toBe("Ana Nova");
    await expect(h.as(ANA, "select update_my_name('   ')")).rejects.toThrow(/invalid_name/);
    await expect(h.as(ANA, "select update_my_name($1)", ["x".repeat(81)])).rejects.toThrow(/invalid_name/);
  });

  it("a foto só aponta para a própria pasta, e ninguém se torna administrador", async () => {
    await h.as(ANA, "update profiles set avatar_path=$2 where id=$1", [ANA, `${ANA}/avatar-123.jpg`]);
    for (const bad of [`${BIA}/avatar-1.jpg`, `${ANA}/../${BIA}/avatar-1.jpg`, `${ANA}/outra.png`]) {
      await expect(h.as(ANA, "update profiles set avatar_path=$2 where id=$1", [ANA, bad]), bad).rejects.toThrow(/check constraint/);
    }
    await expect(h.as(ANA, "update profiles set is_admin=true where id=$1", [ANA])).rejects.toThrow(/permission denied/);
  });
});

describe("dias ativos", () => {
  it("conta criar, concluir e marcar hábito, no dia em que aconteceu", async () => {
    const task = await item(ANA, "task", 3);
    expect(await activeDays(ANA)).toEqual([await day(-3)]);
    await h.as(ANA, "select set_item_done($1, now() - interval '1 day')", [task]);
    const habit = await item(ANA, "habit");
    await h.as(ANA, "select set_habit_amount($1,$2,2)", [habit, await day(-5)]);
    expect(await activeDays(ANA)).toEqual([await day(-5), await day(-3), await day(-1), await day()]);
  });

  it("não conta data no futuro, e cada pessoa vê só os seus, sem poder inventar", async () => {
    await item(ANA, "task", -2);
    expect(await activeDays(ANA)).toEqual([]);
    await item(ANA, "task");
    expect(await activeDays(BIA)).toEqual([]);
    await expect(h.as(ANA, "insert into activity_days values ($1, '2020-01-01')", [ANA])).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "select mark_active($1, '2020-01-01')", [ANA])).rejects.toThrow(/permission denied/);
  });
});

describe("registro de falhas", () => {
  const log = (user: string | null, screen = "/hoje") =>
    value<boolean>(user, "select log_error('screen',$1,'quebrou','pilha','abc123','Android')", [screen]);
  const seen = async (user: string) => (await h.as(user, "select * from app_errors")).rows.length;

  it("cada pessoa vê as suas; quem cuida do app vê todas", async () => {
    await log(ANA);
    await log(BIA);
    expect([await seen(ANA), await seen(BIA)]).toEqual([1, 1]);
    await admin("update profiles set is_admin=true where id=$1", [ANA]);
    expect([await seen(ANA), await seen(BIA)]).toEqual([2, 1]);
    await admin("update profiles set is_admin=false where id=$1", [ANA]);
  });

  it("limita por hora, apaga o que passou de 30 dias e fica fechado a quem não entrou", async () => {
    await admin(
      "insert into app_errors (user_id, at, source, screen, message) values ($1, now() - interval '31 days','screen','/x','antiga')",
      [BIA]);
    for (let i = 0; i < 20; i++) expect(await log(ANA)).toBe(true);
    expect(await log(ANA)).toBe(false);
    expect(await admin("select 1 from app_errors")).toHaveLength(20);
    expect(await log(BIA)).toBe(true);
    await expect(log(null)).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "insert into app_errors (user_id, source, screen, message) values ($1,'screen','/x','y')", [ANA]))
      .rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "delete from app_errors")).rejects.toThrow(/permission denied/);
  });

  it("some junto com a conta", async () => {
    await h.createUser("00000000-0000-0000-0000-00000000000d", "Dani");
    const dani = "00000000-0000-0000-0000-00000000000d";
    await log(dani);
    await item(dani, "task");
    await h.as(dani, "select delete_my_account()");
    expect(await admin("select 1 from app_errors where user_id=$1", [dani])).toHaveLength(0);
    expect(await admin("select 1 from activity_days where user_id=$1", [dani])).toHaveLength(0);
  });
});
