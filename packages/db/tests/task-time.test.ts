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
/** Um instante fixo de um dia de novembro de 2026, na hora de São Paulo. */
const at = (time: string, day = 10) => `2026-11-${String(day).padStart(2, "0")}T${time}:00-03:00`;
const personal = async (user: string) =>
  (await admin<{ id: string }>("select id from spaces where owner_id=$1 and kind='personal'", [user]))[0]!.id;
const task = async (
  user: string,
  title: string,
  options: { time?: string | null; day?: number; data?: object; space?: string } = {},
) => {
  const id = randomUUID();
  const time = options.time === undefined ? "15:00" : options.time;
  await h.as(user,
    `insert into items (id, space_id, owner_id, kind, visibility, title, due_at, data)
     values ($1,$2,$3,'task',$4,$5,$6,$7)`,
    [id, options.space ?? (await personal(user)), user, options.space ? "shared" : "private", title,
      at(time ?? "12:00", options.day), JSON.stringify({ ...(time ? { time } : {}), ...options.data })]);
  return id;
};
const subscribe = (user: string, name: string) =>
  h.as(user, "select save_push_subscription($1,$2,$3)", [
    `https://fcm.googleapis.com/fcm/send/${name}`, "B".repeat(87), "a".repeat(22)]);
const timed = (user: string) =>
  admin<{ title: string; body: string }>(
    "select title, body from notifications where user_id=$1 and ref is not null order by created_at, body", [user]);
const remind = (when: string) => admin("select enqueue_reminders($1)", [when]);
const deliverable = async (when: string) =>
  (await admin<{ body: string }>(
    "select n.body from deliverable_notifications($1) d join notifications n on n.id = d where n.ref is not null order by 1",
    [when])).map((row) => row.body);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
  couple = await value<string>(ANA, "select create_couple_space()");
  const code = await value<string>(ANA, "select create_invite($1,'member')", [couple]);
  await h.as(BIA, "select accept_invite($1)", [code]);
});

beforeEach(async () => {
  for (const table of ["notifications", "push_subscriptions", "items"]) await admin(`delete from ${table}`);
});

describe("horário", () => {
  it("o banco só aceita HH:MM numa tarefa com prazo", async () => {
    await expect(task(ANA, "ok", { time: "23:59" })).resolves.toBeDefined();
    for (const bad of [{ time: "24:00" }, { time: "9:00" }, { time: "09:60" }]) {
      await expect(task(ANA, "ruim", { time: null, data: bad })).rejects.toThrow(/task_time_is_valid/);
    }
    await expect(
      h.as(ANA, "insert into items (space_id, owner_id, kind, title, data) values ($1,$2,'task','x','{\"time\":\"10:00\"}')",
        [await personal(ANA), ANA]),
    ).rejects.toThrow(/task_time_is_valid/);
    await expect(
      h.as(ANA, "insert into items (space_id, owner_id, kind, title, data, due_at) values ($1,$2,'habit','x','{\"time\":\"10:00\"}', now())",
        [await personal(ANA), ANA]),
    ).rejects.toThrow(/task_time_is_valid/);
  });

  it("a próxima repetição nasce no mesmo horário, e reabrir a remove", async () => {
    for (const data of [{ repeat: "daily" }, { repeat: "monthly", repeat_day: 10 }, { repeat: "weekly", weekdays: [4] }]) {
      const id = await task(ANA, data.repeat, { time: "07:45", data });
      const next = randomUUID();
      await h.as(ANA, "select set_item_done($1,$2,$3)", [id, at("08:00"), next]);
      const [born] = await admin<{ t: string }>(
        "select to_char(due_at at time zone 'America/Sao_Paulo', 'HH24:MI') t from items where id=$1", [next]);
      expect(born!.t, data.repeat).toBe("07:45");
      await h.as(ANA, "select set_item_done($1,null,null)", [id]);
      expect(await admin("select 1 from items where id=$1", [next])).toEqual([]);
    }
  });
});

describe("aviso na hora marcada", () => {
  it("avisa na hora, uma vez, e não o que passou há muito", async () => {
    await subscribe(ANA, "a");
    await task(ANA, "Ligar para o banco", { time: "15:00" });
    await task(ANA, "Sem hora", { time: null });
    await remind(at("14:55"));
    expect(await timed(ANA)).toEqual([]);
    await remind(at("15:00"));
    await remind(at("15:05"));
    expect(await timed(ANA)).toEqual([{ title: "Tarefa das 15h", body: "Ligar para o banco" }]);

    await admin("delete from notifications");
    await remind(at("16:05"));
    expect(await timed(ANA)).toEqual([]);
  });

  it("o resumo do dia mostra os horários, em ordem", async () => {
    await subscribe(ANA, "a");
    await task(ANA, "Sem hora", { time: null });
    await task(ANA, "Tarde", { time: "15:30" });
    await task(ANA, "Cedo", { time: "08:00" });
    await remind(at("12:00"));
    const [summary] = await admin<{ body: string }>("select body from notifications where ref is null");
    expect(summary!.body).toBe("3 tarefas para hoje: Cedo (8h), Tarde (15h30), Sem hora.");
  });

  it("Só você avisa só quem criou; compartilhada, quem está com a vez ou os dois", async () => {
    await subscribe(ANA, "a");
    await subscribe(BIA, "b");
    await task(ANA, "Segredo");
    await task(ANA, "Dos dois", { space: couple });
    await task(ANA, "Da Bia", { space: couple, data: { assignee: BIA } });
    await remind(at("15:00"));
    expect((await timed(ANA)).map((n) => n.body).sort()).toEqual(["Dos dois", "Segredo"]);
    expect((await timed(BIA)).map((n) => n.body).sort()).toEqual(["Da Bia", "Dos dois"]);
  });

  it("concluída, excluída ou adiada antes de sair não avisa; remarcada avisa de novo", async () => {
    await subscribe(ANA, "a");
    const done = await task(ANA, "Feita");
    const gone = await task(ANA, "Excluída");
    const moved = await task(ANA, "Adiada");
    await task(ANA, "Fica");
    await remind(at("15:00"));
    expect(await deliverable(at("15:00"))).toEqual(["Adiada", "Excluída", "Feita", "Fica"]);
    await h.as(ANA, "select set_item_done($1,$2,null)", [done, at("15:01")]);
    await h.as(ANA, "update items set deleted_at = now() where id=$1", [gone]);
    await h.as(ANA, "update items set due_at=$2 where id=$1", [moved, at("15:00", 11)]);
    expect(await deliverable(at("15:05"))).toEqual(["Fica"]);
    await remind(at("15:00", 11));
    expect((await timed(ANA)).filter((n) => n.body === "Adiada")).toHaveLength(2);
    expect(await deliverable(at("15:00", 11))).toContain("Adiada");
  });

  it("no silêncio, espera terminar; com o tipo desligado, não guarda", async () => {
    await subscribe(ANA, "a");
    await task(ANA, "Madrugada", { time: "06:30" });
    await remind(at("06:30"));
    expect(await deliverable(at("06:35"))).toEqual([]);
    expect(await deliverable(at("08:05"))).toEqual(["Madrugada"]);

    await admin("delete from notifications");
    await h.as(ANA, "insert into notification_settings (user_id, types_off) values ($1, '{tasks}')", [ANA]);
    await remind(at("06:30"));
    expect(await timed(ANA)).toEqual([]);
    await admin("delete from notification_settings");
  });
});

describe("desfazer exclusão", () => {
  const remove = (user: string, id: string, value: string | null) =>
    h.as(user, "update items set deleted_at=$2 where id=$1 returning id", [id, value]);

  it("quem pode excluir pode desfazer; os outros, não", async () => {
    const mine = await task(ANA, "Minha");
    await remove(ANA, mine, at("10:00"));
    expect((await remove(BIA, mine, null)).rows).toEqual([]);
    expect((await remove(ANA, mine, null)).rows).toHaveLength(1);

    const shared = await task(ANA, "Compartilhada", { space: couple });
    await remove(ANA, shared, at("10:00"));
    await expect(remove(BIA, shared, null)).rejects.toThrow(/only_owner_deletes/);
    expect((await remove(ANA, shared, null)).rows).toHaveLength(1);

    const item = randomUUID();
    await h.as(ANA,
      "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'list_item','shared','Pão','{\"list\":\"market\"}')",
      [item, couple, ANA]);
    await remove(BIA, item, at("10:00"));
    expect((await remove(BIA, item, null)).rows).toHaveLength(1);
  });
});
