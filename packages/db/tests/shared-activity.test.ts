import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const CAIO = "00000000-0000-0000-0000-00000000000c";

let h: Awaited<ReturnType<typeof createDatabase>>;
let couple: string;

const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const value = async <T>(user: string | null, sql: string, params: unknown[] = []) =>
  Object.values((await h.as<Record<string, T>>(user, sql, params)).rows[0] ?? {})[0] as T;
const personal = async (user: string) =>
  (await admin<{ id: string }>("select id from spaces where owner_id=$1 and kind='personal'", [user]))[0]!.id;

/** Um dia de semana fixo (terça) no futuro das datas de teste, na hora de São Paulo. */
const at = (time: string, day = "2026-11-10") => `${day}T${time}:00-03:00`;

async function item(
  user: string,
  kind: string,
  title: string,
  options: { shared?: boolean; data?: object; due?: string; id?: string } = {},
) {
  const id = options.id ?? randomUUID();
  const shared = options.shared ?? true;
  await h.as(user,
    `insert into items (id, space_id, owner_id, kind, visibility, title, data, due_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [id, shared ? couple : await personal(user), user, kind, shared ? "shared" : "private", title,
      JSON.stringify(options.data ?? (kind === "list_item" ? { list: "market" } : {})), options.due ?? null]);
  return id;
}
const remove = (user: string, id: string, deleted = true) =>
  h.as(user, `update items set deleted_at = ${deleted ? "now()" : "null"} where id=$1`, [id]);
const done = (user: string, id: string, isDone = true) =>
  h.as(user, `select set_item_done($1, ${isDone ? "now()" : "null"}, null)`, [id]);

const log = async (user: string) =>
  (await h.as<{ actor_id: string; action: string; kind: string; title: string }>(
    user, "select actor_id, action, kind, title from activity_log order by id")).rows
    .map((r) => `${r.actor_id === ANA ? "Ana" : "Bia"} ${r.action} ${r.kind} ${r.title}`);

const subscribe = (user: string, name: string) =>
  h.as(user, "select save_push_subscription($1,$2,$3)", [
    `https://fcm.googleapis.com/fcm/send/${name}`, "B".repeat(87), "a".repeat(22)]);
/** Põe o que há no histórico num instante fixo, para o agrupamento não depender do relógio. */
const happenedAt = (when: string) => admin("update activity_log set at = $1", [when]);
const run = (when: string) => admin("select enqueue_activity($1)", [when]);
const inbox = async (user: string) =>
  (await admin<{ kind: string; title: string; body: string; url: string }>(
    "select kind, title, body, url from notifications where user_id=$1 order by created_at, kind", [user]));

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"], [CAIO, "Caio"]] as const) await h.createUser(id, name);
  couple = await value<string>(ANA, "select create_couple_space()");
  const code = await value<string>(ANA, "select create_invite($1,'member')", [couple]);
  await h.as(BIA, "select accept_invite($1)", [code]);
  // Quem entrou, entrou bem antes dos instantes usados nos testes.
  await admin("update space_members set joined_at = '2026-11-01'");
});

beforeEach(async () => {
  for (const table of ["notifications", "notification_settings", "push_subscriptions", "activity_cursor",
    "habit_checks", "items", "lists", "activity_log"]) {
    await admin(`delete from ${table}`);
  }
});

describe("histórico", () => {
  it("registra o compartilhado, e quem está de fora não lê", async () => {
    const task = await item(ANA, "task", "Pagar jardineiro");
    await done(BIA, task);
    await admin("update activity_log set at = now() - interval '1 hour'");
    await done(ANA, task, false);
    const bread = await item(BIA, "list_item", "Pão");
    await remove(ANA, bread);
    expect(await log(ANA)).toEqual([
      "Ana created task Pagar jardineiro",
      "Bia done task Pagar jardineiro",
      "Ana reopened task Pagar jardineiro",
      "Bia created list_item Pão",
      "Ana deleted list_item Pão",
    ]);
    expect(await log(BIA)).toHaveLength(5);
    expect(await log(CAIO)).toEqual([]);
    await expect(h.as(null, "select * from activity_log")).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "delete from activity_log")).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "select enqueue_activity(now())")).rejects.toThrow(/permission denied/);
  });

  it("Só você nunca entra; voltando a ser Só você, o que havia sai", async () => {
    const secret = await item(ANA, "task", "Presente surpresa", { shared: false });
    await done(ANA, secret);
    await remove(ANA, secret);
    expect(await admin("select 1 from activity_log")).toEqual([]);

    const task = await item(ANA, "task", "Era dos dois");
    await h.as(ANA, "select move_item_to($1,'personal')", [task]);
    expect(await log(BIA)).toEqual([]);
    await h.as(ANA, "select move_item_to($1,'couple')", [task]);
    expect(await log(BIA)).toEqual(["Ana shared task Era dos dois"]);
  });

  it("desfazer não deixa rastro: exclusão restaurada e toque errado", async () => {
    const task = await item(ANA, "task", "Lixo");
    await remove(ANA, task);
    await remove(ANA, task, false);
    await done(ANA, task);
    await done(ANA, task, false);
    expect(await log(BIA)).toEqual(["Ana created task Lixo"]);
  });

  it("a próxima de uma repetição só aparece quando a vez muda de pessoa", async () => {
    const alone = await item(ANA, "task", "Plantas", { data: { repeat: "daily" }, due: at("12:00") });
    await done(ANA, alone);
    const turns = await item(ANA, "task", "Louça", {
      data: { repeat: "daily", assignee: ANA, rotation: [ANA, BIA] }, due: at("12:00") });
    await done(ANA, turns);
    expect(await log(BIA)).toEqual([
      "Ana created task Plantas", "Ana done task Plantas",
      "Ana created task Louça", "Ana done task Louça", "Ana assigned task Louça",
    ]);
    // Reabrir apaga a próxima, e o registro dela vai junto.
    await done(ANA, turns, false);
    expect((await log(BIA)).filter((line) => line.includes("Louça"))).toEqual(["Ana created task Louça"]);
  });

  it("hábito marcado hoje entra e sai ao desmarcar; listas contam uma vez", async () => {
    const habit = await item(ANA, "habit", "Caminhar");
    const today = "(now() at time zone 'America/Sao_Paulo')::date";
    await h.as(BIA, `insert into habit_checks (item_id, day, user_id) values ($1, ${today}, $2)`, [habit, BIA]);
    await h.as(BIA, `insert into habit_checks (item_id, day, user_id) values ($1, ${today} - 3, $2)`, [habit, BIA]);
    expect(await log(ANA)).toEqual(["Ana created habit Caminhar", "Bia checked habit Caminhar"]);
    await h.as(BIA, `delete from habit_checks where item_id=$1 and day=${today} and user_id=$2`, [habit, BIA]);
    expect(await log(ANA)).toEqual(["Ana created habit Caminhar"]);

    await admin("delete from activity_log");
    const list = randomUUID();
    await h.as(ANA, "insert into lists (id, space_id, owner_id, name) values ($1,$2,$3,'Viagem')",
      [list, await personal(ANA), ANA]);
    await item(ANA, "list_item", "Mala", { shared: false, data: { list } });
    await h.as(ANA, "select move_list($1,'couple')", [list]);
    await h.as(ANA, "select delete_list($1)", [list]);
    expect(await log(BIA)).toEqual(["Ana shared list Viagem", "Ana deleted list Viagem"]);
  });
});

describe("avisos do que a outra pessoa fez", () => {
  beforeEach(async () => {
    await subscribe(ANA, "a");
    await subscribe(BIA, "b");
  });

  it("junta tudo num aviso, depois de um tempo sem novidade, e só para a outra pessoa", async () => {
    for (const name of ["Leite", "Pão", "Ovos", "Café", "Arroz"]) await item(ANA, "list_item", name);
    await happenedAt(at("10:00"));
    await run(at("10:02"));
    expect(await inbox(BIA)).toEqual([]);
    await run(at("10:03"));
    await run(at("10:08"));
    expect(await inbox(ANA)).toEqual([]);
    expect(await inbox(BIA)).toEqual([
      { kind: "activity", title: "Ana · Casal", body: expect.stringMatching(/^Pôs no Mercado: .+ e mais 2\.$/), url: "/listas#casal" },
    ]);
  });

  it("quem não para de mexer avisa 15 minutos depois da primeira novidade", async () => {
    await item(ANA, "list_item", "Leite");
    await admin("update activity_log set at = $1", [at("10:00")]);
    await item(ANA, "list_item", "Pão");
    await admin("update activity_log set at = $1 where title = 'Pão'", [at("10:14")]);
    await run(at("10:14"));
    expect(await inbox(BIA)).toEqual([]);
    await run(at("10:15"));
    expect(await inbox(BIA)).toHaveLength(1);
  });

  it("tarefa deixada com a pessoa tem aviso próprio; a com outro responsável não avisa", async () => {
    await item(ANA, "task", "Ligar para o banco", { data: { assignee: BIA } });
    await item(ANA, "task", "Minha mesmo", { data: { assignee: ANA } });
    const open = await item(ANA, "task", "Comprar lâmpada");
    await item(ANA, "habit", "Ler");
    await item(ANA, "list_item", "Leite");
    const finished = await item(BIA, "task", "Trocar o gás");
    await done(ANA, finished);
    await admin("delete from activity_log where actor_id=$1", [BIA]);
    await happenedAt(at("10:00"));
    await run(at("10:05"));
    expect(await inbox(BIA)).toEqual([
      {
        kind: "activity", title: "Ana · Casal", url: "/espacos/atividade",
        body: "Pôs no Mercado: Leite. Tarefa nova: Comprar lâmpada. Hábito novo: Ler. Concluiu: Trocar o gás.",
      },
      { kind: "assigned", title: "Ana deixou uma tarefa com você", body: "Ligar para o banco.", url: "/tarefas" },
    ]);

    // Passar a tarefa adiante depois também avisa.
    await admin("delete from notifications");
    await h.as(ANA, "update items set data = data || jsonb_build_object('assignee', $2::text) where id=$1", [open, BIA]);
    await happenedAt(at("11:00"));
    await run(at("11:05"));
    expect(await inbox(BIA)).toEqual([expect.objectContaining({ kind: "assigned", body: "Comprar lâmpada." })]);
  });

  it("o que foi desfeito, marcado ou tirado antes de sair não avisa", async () => {
    const bought = await item(ANA, "list_item", "Comprado");
    await done(ANA, bought);
    const gone = await item(ANA, "list_item", "Tirado");
    await remove(ANA, gone);
    const hidden = await item(ANA, "task", "Virou só minha");
    await h.as(ANA, "select move_item_to($1,'personal')", [hidden]);
    await happenedAt(at("10:00"));
    await run(at("10:05"));
    expect(await inbox(BIA)).toEqual([]);
  });

  it("no silêncio espera e junta; cada tipo desliga separado", async () => {
    await item(ANA, "list_item", "Leite");
    await happenedAt(at("23:00", "2026-11-09"));
    await run(at("23:05", "2026-11-09"));
    expect(await inbox(BIA)).toEqual([]);
    await run(at("08:05"));
    expect(await inbox(BIA)).toHaveLength(1);

    await admin("delete from notifications");
    await h.as(BIA, "insert into notification_settings (user_id, types_off) values ($1,'{activity}')", [BIA]);
    await item(ANA, "list_item", "Pão");
    await item(ANA, "task", "Para a Bia", { data: { assignee: BIA } });
    await happenedAt(at("10:00"));
    await run(at("10:05"));
    expect((await inbox(BIA)).map((n) => n.kind)).toEqual(["assigned"]);
  });
});

describe("resumo da semana", () => {
  const SUNDAY = "2026-11-15";
  const weekly = async (user: string, when: string) => {
    await admin("select enqueue_weekly($1)", [when]);
    return (await inbox(user)).filter((n) => n.kind === "weekly");
  };

  it("sai no dia e na hora escolhidos, uma vez, com o que a pessoa enxerga", async () => {
    await subscribe(BIA, "b");
    const finished = await item(ANA, "task", "Feita");
    await admin("update items set done_at=$2 where id=$1", [finished, at("09:00", "2026-11-12")]);
    const old = await item(ANA, "task", "Antiga");
    await admin("update items set done_at=$2 where id=$1", [old, at("09:00", "2026-11-01")]);
    const private_ = await item(ANA, "task", "Só da Ana", { shared: false });
    await admin("update items set done_at=$2 where id=$1", [private_, at("09:00", "2026-11-12")]);
    await item(ANA, "task", "Semana que vem", { due: at("12:00", "2026-11-18") });
    const habit = await item(BIA, "habit", "Correr");
    await admin("insert into habit_checks (item_id, day, user_id) values ($1,'2026-11-14',$2)", [habit, BIA]);
    await item(BIA, "habit", "Ler", {
      data: { tracker: { target: 300, start: "2026-01-01", end: "2026-12-31", mode: "each" } } });

    expect(await weekly(BIA, at("17:59", SUNDAY))).toEqual([]);
    expect(await weekly(BIA, at("18:00", "2026-11-14"))).toEqual([]);
    await weekly(BIA, at("18:00", SUNDAY));
    expect(await weekly(BIA, at("19:00", SUNDAY))).toEqual([{
      kind: "weekly", title: "Seu resumo da semana", url: "/resumo",
      body: "Últimos 7 dias: 1 tarefa feita e 1 marcação de hábito. Próximos 7 dias: 1 tarefa. Metas: 1 para retomar.",
    }]);
  });

  it("dá para escolher o dia, desligar, e sem nada a contar não sai", async () => {
    await subscribe(BIA, "b");
    expect(await weekly(BIA, at("18:00", SUNDAY))).toEqual([]);
    await item(ANA, "task", "Semana que vem", { due: at("12:00", "2026-11-18") });
    await h.as(BIA, "insert into notification_settings (user_id, weekly_day, weekly_hour) values ($1,6,9)", [BIA]);
    expect(await weekly(BIA, at("18:00", "2026-11-13"))).toEqual([]);
    expect(await weekly(BIA, at("09:00", "2026-11-14"))).toHaveLength(1);
    await admin("delete from notifications");
    await h.as(BIA, "update notification_settings set types_off='{weekly}' where user_id=$1", [BIA]);
    expect(await weekly(BIA, at("09:00", "2026-11-14"))).toEqual([]);
  });
});

describe("saída e exclusão de conta", () => {
  it("quem fica continua vendo o histórico do que ficou, sem o nome de quem saiu", async () => {
    await h.createUser("00000000-0000-0000-0000-00000000000d", "Duda");
    const duda = "00000000-0000-0000-0000-00000000000d";
    const family = await value<string>(duda, "select create_family_space()");
    const code = await value<string>(duda, "select create_invite($1,'guardian')", [family]);
    await h.as(CAIO, "select accept_invite($1)", [code]);
    await h.as(duda, "insert into items (space_id, owner_id, kind, visibility, title) values ($1,$2,'task','shared','Da casa')", [family, duda]);
    await h.as(duda, "insert into items (space_id, owner_id, kind, title) values ($1,$2,'task','Privada')", [await personal(duda), duda]);
    await h.as(duda, "select delete_my_account()");
    const rows = (await h.as<{ actor_id: string | null; title: string; action: string }>(
      CAIO, "select actor_id, title, action from activity_log where space_id=$1", [family])).rows;
    expect(rows).toEqual([{ actor_id: null, title: "Da casa", action: "created" }]);
  });
});
