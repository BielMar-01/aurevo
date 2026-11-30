import { trackerProgress } from "../../core/src/habit";
import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const EVA = "00000000-0000-0000-0000-00000000000e";
const KEY = "B".repeat(87);

let h: Awaited<ReturnType<typeof createDatabase>>;
let couple: string;

const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const value = async <T>(user: string | null, sql: string, params: unknown[] = []) =>
  Object.values((await h.as<Record<string, T>>(user, sql, params)).rows[0] ?? {})[0] as T;
/** Hoje em São Paulo, mais alguns dias. */
const day = async (plus = 0) =>
  (await admin<{ d: string }>("select ((now() at time zone 'America/Sao_Paulo')::date + $1::int)::text d", [plus]))[0]!.d;
const personal = async (user: string) =>
  (await admin<{ id: string }>("select id from spaces where owner_id=$1 and kind='personal'", [user]))[0]!.id;

async function habit(user: string, title: string, data: object, space?: string) {
  const id = randomUUID();
  await h.as(user,
    "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'habit',$4,$5,$6)",
    [id, space ?? (await personal(user)), user, space ? "shared" : "private", title, JSON.stringify(data)]);
  return id;
}
const tracker = async (extra: object = {}) =>
  ({ target: 100, start: await day(-9), end: await day(90), mode: "each", ...extra });
const set = (user: string, id: string, on: string, amount: number) =>
  value<boolean>(user, "select set_habit_amount($1,$2,$3)", [id, on, amount]);
const amounts = (id: string) =>
  admin<{ user_id: string; amount: number }>(
    "select user_id, amount from habit_checks where item_id=$1 order by day, user_id", [id]);

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"], [EVA, "Eva"]] as const) await h.createUser(id, name);
  couple = await value<string>(ANA, "select create_couple_space()");
  const code = await value<string>(ANA, "select create_invite($1,$2)", [couple, "member"]);
  await h.as(BIA, "select accept_invite($1)", [code]);
});

beforeEach(async () => {
  for (const table of ["notifications", "notification_settings", "push_subscriptions", "habit_checks"]) {
    await admin(`delete from ${table}`);
  }
  await admin("delete from items");
});

describe("meta do hábito", () => {
  it("grava uma meta válida e recusa as que não fecham", async () => {
    const good = { target: 156, unit: "capítulos", start: "2027-01-01", end: "2027-12-31", mode: "each" };
    await expect(habit(ANA, "Ler", { tracker: good })).resolves.toBeDefined();
    for (const bad of [
      { tracker: { ...good, target: 0 } },
      { tracker: { ...good, target: 2.5 } },
      { tracker: { ...good, target: "156" } },
      { tracker: { ...good, mode: "x" } },
      { tracker: { ...good, end: "2026-12-31" } },
      { tracker: { ...good, end: "2031-01-01" } },
      { tracker: { ...good, start: "ontem" } },
      { tracker: { ...good, end: "2027-02-30" } },
      { tracker: { ...good, unit: "x".repeat(21) } },
      { tracker: { target: 1 } },
      { tracker: "muito" },
      { tracker: good, times_per_week: 3 },
      { tracker: good, weekdays: [1] },
    ]) {
      await expect(habit(ANA, "Ruim", bad), JSON.stringify(bad)).rejects.toThrow();
    }
  });
});

describe("quantidade por dia", () => {
  it("define, troca sem somar de novo e cada pessoa tem a sua", async () => {
    const id = await habit(ANA, "Ler", { tracker: await tracker() }, couple);
    expect(await set(ANA, id, await day(), 2)).toBe(true);
    expect(await set(ANA, id, await day(), 3)).toBe(true);
    expect(await set(ANA, id, await day(), 3)).toBe(true);
    expect(await set(BIA, id, await day(), 5)).toBe(true);
    expect((await amounts(id)).map((r) => [r.user_id, r.amount])).toEqual([[ANA, 3], [BIA, 5]]);
  });

  it("marcar sem quantidade vale 1, como na versão anterior do app", async () => {
    const id = await habit(ANA, "Água", {});
    await h.as(ANA, "insert into habit_checks (item_id, day, user_id) values ($1,$2,$3)", [id, await day(), ANA]);
    expect((await amounts(id))[0]!.amount).toBe(1);
  });

  it("não aceita futuro, hábito dos outros, excluído, quantidade inválida nem quem não tem conta", async () => {
    const mine = await habit(ANA, "Meu", {});
    const shared = await habit(ANA, "Nosso", {}, couple);
    expect(await set(ANA, mine, await day(1), 1)).toBe(false);
    expect(await set(BIA, mine, await day(), 1)).toBe(false);
    expect(await set(EVA, shared, await day(), 1)).toBe(false);
    await expect(set(ANA, mine, await day(), 0)).rejects.toThrow(/check constraint/);
    await expect(set(ANA, mine, await day(), 100001)).rejects.toThrow(/check constraint/);
    await expect(value(null, "select set_habit_amount($1,$2,1)", [mine, await day()])).rejects.toThrow(/permission denied/);
    await h.as(ANA, "update items set deleted_at = now() where id=$1", [mine]);
    expect(await set(ANA, mine, await day(), 1)).toBe(false);
    expect(await amounts(mine)).toHaveLength(0);
  });

  it("ninguém muda a quantidade direto na tabela", async () => {
    const id = await habit(ANA, "Nosso", {}, couple);
    await set(ANA, id, await day(), 2);
    await expect(h.as(BIA, "update habit_checks set amount = 99 where item_id=$1", [id])).rejects.toThrow(/permission denied/);
  });
});

describe("onde nasce o que é novo", () => {
  it("cada pessoa grava e lê só a própria escolha", async () => {
    await h.as(ANA, "update profiles set default_share='family' where id=$1", [ANA]);
    await h.as(BIA, "update profiles set default_share='personal' where id=$1", [ANA]);
    expect(await value(ANA, "select default_share from profiles where id=$1", [ANA])).toBe("family");
    expect((await h.as(BIA, "select 1 from profiles where id=$1", [ANA])).rows).toHaveLength(0);
    await expect(h.as(ANA, "update profiles set default_share='todos' where id=$1", [ANA])).rejects.toThrow(/check constraint/);
  });
});

describe("lembrete das metas", () => {
  const subscribe = (user: string) =>
    h.as(user, "select save_push_subscription($1,$2,$3)", [
      `https://fcm.googleapis.com/fcm/send/${user}`, KEY, "a".repeat(22)]);
  const remind = async () => {
    await admin("delete from notifications");
    await admin(
      "select enqueue_reminders((((now() at time zone 'America/Sao_Paulo')::date) + time '20:30') at time zone 'America/Sao_Paulo')");
  };
  const habitsNotice = async (user: string) =>
    (await admin<{ body: string; url: string }>(
      "select body, url from notifications where user_id=$1 and kind='habits'", [user]))[0];

  it("só lembra quem está atrás do ritmo, dentro do período", async () => {
    await subscribe(ANA);
    // Dia 10 de 100, meta 100: eram esperados 10.
    const late = await habit(ANA, "Atrasada", { tracker: await tracker() });
    const onPace = await habit(ANA, "Em dia", { tracker: await tracker() });
    await set(ANA, onPace, await day(-1), 10);
    await set(ANA, late, await day(-1), 9);
    await habit(ANA, "Futura", { tracker: await tracker({ start: await day(1) }) });
    await habit(ANA, "Encerrada", { tracker: await tracker({ start: await day(-30), end: await day(-1) }) });
    await remind();
    expect(await habitsNotice(ANA)).toEqual({ body: "Ainda falta marcar: Atrasada.", url: "/habitos" });
  });

  it("quem já marcou hoje não recebe, mesmo atrás do ritmo", async () => {
    await subscribe(ANA);
    const id = await habit(ANA, "Ler", { tracker: await tracker() });
    await set(ANA, id, await day(), 1);
    await remind();
    expect(await habitsNotice(ANA)).toBeUndefined();
  });

  it("em conjunto soma as duas pessoas; cada uma a sua, não", async () => {
    await subscribe(ANA);
    const joint = await habit(ANA, "Juntas", { tracker: await tracker({ mode: "joint" }) }, couple);
    const each = await habit(ANA, "Separadas", { tracker: await tracker() }, couple);
    for (const id of [joint, each]) await set(BIA, id, await day(-1), 10);
    await remind();
    expect((await habitsNotice(ANA))!.body).toBe("Ainda falta marcar: Separadas.");
  });

  it("o ritmo do banco é o mesmo do app", async () => {
    const goal = { target: 156, start: "2027-01-01", end: "2027-12-31", mode: "each" as const };
    const id = await habit(ANA, "Ler", { tracker: goal });
    for (const on of ["2026-12-31", "2027-01-01", "2027-01-03", "2027-02-15", "2027-07-02", "2027-12-30", "2027-12-31", "2028-01-01"]) {
      const { expected } = trackerProgress(goal, 0, 0, on);
      const behind = async () =>
        (await admin<{ b: boolean }>(
          "select habit_tracker_behind(i, $2, $3) b from items i where id=$1", [id, ANA, on]))[0]!.b;
      const inPeriod = on >= goal.start && on <= goal.end;
      expect(await behind(), on).toBe(inPeriod && expected > 0);
    }
  });
});
