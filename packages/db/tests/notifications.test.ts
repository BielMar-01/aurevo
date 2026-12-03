import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const TIO = "00000000-0000-0000-0000-00000000000c";
const SECRET = "segredo-de-teste-com-bastante-tamanho";

let h: Awaited<ReturnType<typeof createDatabase>>;
let family: string;
let lia: string;

const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const value = async <T>(user: string | null, sql: string, params: unknown[] = []) =>
  Object.values((await h.as<Record<string, T>>(user, sql, params)).rows[0] ?? {})[0] as T;
const today = async () => (await admin<{ d: string }>("select (now() at time zone 'America/Sao_Paulo')::date::text d"))[0]!.d;
/** Um instante de hoje (ou de outro dia) na hora de São Paulo. */
const at = async (hour: number, plusDays = 0) =>
  (await admin<{ t: string }>(
    "select ((((now() at time zone 'America/Sao_Paulo')::date + $2::int) + make_time($1,30,0)) at time zone 'America/Sao_Paulo')::text t",
    [hour, plusDays]))[0]!.t;
const endpoint = (name: string) => `https://fcm.googleapis.com/fcm/send/${name}`;
const KEY = "B".repeat(87);
const subscribe = (user: string, name: string) =>
  h.as(user, "select save_push_subscription($1,$2,$3)", [endpoint(name), KEY, "a".repeat(22)]);
const personal = async (user: string) =>
  (await admin<{ id: string }>("select id from spaces where owner_id=$1 and kind='personal'", [user]))[0]!.id;
const item = async (user: string, kind: string, title: string, extra: { due?: number | null; data?: object; space?: string } = {}) => {
  const id = randomUUID();
  const due = extra.due === undefined ? 0 : extra.due;
  await h.as(user,
    `insert into items (id, space_id, owner_id, kind, visibility, title, data, due_at) values ($1,$2,$3,$4,$5,$6,$7,
      case when $8::int is null then null
           else (((now() at time zone 'America/Sao_Paulo')::date + $8::int) + time '12:00') at time zone 'America/Sao_Paulo' end)`,
    [id, extra.space ?? (await personal(user)), user, kind, extra.space ? "shared" : "private", title,
      JSON.stringify(extra.data ?? {}), due]);
  return id;
};
/** O histórico e o resumo da semana dependem do relógio; têm testes próprios, com instantes fixos. */
const remind = async (hour: number, plusDays = 0) => {
  await admin("delete from activity_log");
  await admin("select enqueue_reminders($1)", [await at(hour, plusDays)]);
  await admin("delete from notifications where kind = 'weekly'");
};
const queued = (user: string) =>
  admin<{ kind: string; title: string; body: string; url: string }>(
    "select kind, title, body, url from notifications where user_id=$1 and kind not in ('assigned','activity','weekly') order by kind, created_at", [user]);
const bodyOf = async (user: string, kind: string) => (await queued(user)).find((n) => n.kind === kind)?.body;
const deliverable = async (hour: number) =>
  (await admin("select d from deliverable_notifications($1) d", [await at(hour)])).length;
const settings = (user: string, fields: Record<string, unknown>) => {
  const keys = Object.keys(fields);
  return h.as(user,
    `insert into notification_settings (user_id, ${keys.join(",")}) values ($1, ${keys.map((_, i) => `$${i + 2}`)})
     on conflict (user_id) do update set ${keys.map((k) => `${k} = excluded.${k}`)}`,
    [user, ...Object.values(fields)]);
};

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"], [TIO, "Tio"]] as const) await h.createUser(id, name);
  await admin("insert into app_secrets (name, hash) values ('dispatch', secret_hash($1))", [SECRET]);
  family = await value<string>(ANA, "select create_family_space()");
  for (const [guest, role] of [[BIA, "guardian"], [TIO, "member"]] as const) {
    const code = await value<string>(ANA, "select create_invite($1,$2)", [family, role]);
    await h.as(guest, "select accept_invite($1)", [code]);
  }
  lia = await value<string>(ANA, "select add_child($1,'Lia',true)", [family]);
});

beforeEach(async () => {
  for (const table of ["notifications", "notification_settings", "push_subscriptions", "habit_checks"]) {
    await admin(`delete from ${table}`);
  }
  await admin("delete from items where kind <> 'kid_mission'");
});

describe("aparelhos", () => {
  it("só aceita os serviços de push dos navegadores", async () => {
    const save = (url: string) => h.as(ANA, "select save_push_subscription($1,$2,$3)", [url, KEY, "a".repeat(22)]);
    for (const ok of [endpoint("x"), "https://web.push.apple.com/abc", "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://wns2-by3p.notify.windows.com/w/?token=abc"]) {
      await expect(save(ok)).resolves.toBeDefined();
    }
    for (const bad of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/latest",
      "https://fcm.googleapis.com.evil.dev/x", "https://evil.dev/https://fcm.googleapis.com/x",
      "https://evilpush.apple.com.evil.dev/x", "https://fcm.googleapis.com@evil.dev/x", "https://evilnotify.windows.com/x"]) {
      await expect(save(bad), bad).rejects.toThrow(/check constraint/);
    }
  });

  it("cada pessoa vê só os seus, o aparelho vai para quem entrou por último e há limite de 10", async () => {
    await subscribe(ANA, "um");
    await expect(h.as(null, "select save_push_subscription('x','y','z')")).rejects.toThrow(/permission denied/);
    expect((await h.as(BIA, "select * from push_subscriptions")).rows).toEqual([]);
    await subscribe(BIA, "um");
    expect((await h.as(ANA, "select * from push_subscriptions")).rows).toEqual([]);
    for (let i = 0; i < 12; i++) await subscribe(ANA, `n${i}`);
    expect((await h.as(ANA, "select * from push_subscriptions")).rows).toHaveLength(10);
  });
});

describe("lembretes", () => {
  it("contas na véspera e no dia, sem valores por padrão", async () => {
    await subscribe(ANA, "a");
    await item(ANA, "bill", "Energia", { data: { amount_cents: 123456 } });
    await item(ANA, "bill", "Água", { due: 1, data: { amount_cents: 5000 } });
    await item(ANA, "bill", "Longe", { due: 3, data: { amount_cents: 5000 } });
    await item(ANA, "bill", "Salário", { data: { amount_cents: 5000, income: true } });
    await item(ANA, "bill", "Parada", { data: { amount_cents: 5000, paused: true } });
    await remind(8);
    expect(await queued(ANA)).toEqual([]);
    await remind(9);
    await remind(10);
    expect(await queued(ANA)).toEqual([
      { kind: "bills", title: "Contas a pagar", body: "Vence hoje: Energia. Vence amanhã: Água.", url: "/dinheiro" },
    ]);
  });

  it("mostra valores só para quem pediu", async () => {
    await subscribe(ANA, "a");
    await settings(ANA, { show_values: true });
    await item(ANA, "bill", "Energia", { data: { amount_cents: 123456 } });
    await remind(9);
    expect(await bodyOf(ANA, "bills")).toBe("Vence hoje: Energia (R$ 1.234,56).");
  });

  it("sem aparelho, desligado ou com o tipo desligado, não guarda nada", async () => {
    await item(ANA, "task", "Tarefa");
    await remind(9);
    expect(await queued(ANA)).toEqual([]);
    await subscribe(ANA, "a");
    await settings(ANA, { types_off: ["tasks"] });
    await remind(9);
    expect(await queued(ANA)).toEqual([]);
    await settings(ANA, { types_off: [], enabled: false });
    await remind(9);
    expect(await queued(ANA)).toEqual([]);
    await expect(settings(ANA, { types_off: ["outro"] })).rejects.toThrow(/check constraint/);
  });

  it("o que é Só você nunca avisa outra pessoa; com responsável, avisa só ele", async () => {
    for (const [user, name] of [[ANA, "a"], [BIA, "b"], [TIO, "c"]] as const) await subscribe(user, name);
    await item(ANA, "task", "Segredo");
    await item(ANA, "task", "De todos", { space: family });
    await item(ANA, "task", "Da Bia", { space: family, data: { assignee: BIA } });
    await item(ANA, "bill", "Luz", { space: family, data: { amount_cents: 100, payer: TIO } });
    await item(ANA, "task", "Outro dia", { due: 2 });
    await item(ANA, "task", "Sem data", { due: null });
    await remind(9);
    expect(await bodyOf(ANA, "tasks")).toBe("2 tarefas para hoje: Segredo, De todos.");
    expect(await bodyOf(BIA, "tasks")).toBe("2 tarefas para hoje: De todos, Da Bia.");
    expect(await bodyOf(TIO, "tasks")).toBe("1 tarefa para hoje: De todos.");
    expect([await bodyOf(ANA, "bills"), await bodyOf(BIA, "bills"), await bodyOf(TIO, "bills")])
      .toEqual([undefined, undefined, "Vence hoje: Luz."]);
  });

  it("hábitos: só o que vale hoje e ainda não foi marcado", async () => {
    await subscribe(ANA, "a");
    const dow = (await admin<{ d: number }>("select extract(dow from (now() at time zone 'America/Sao_Paulo')::date)::int d"))[0]!.d;
    const habit = (title: string, data: object = {}) => item(ANA, "habit", title, { due: null, data });
    await habit("Ler");
    await habit("Hoje vale", { weekdays: [dow] });
    await habit("Hoje não", { weekdays: [(dow + 1) % 7] });
    const done = await habit("Feito");
    const week = await habit("Semana cumprida", { times_per_week: 1 });
    for (const id of [done, week]) {
      await h.as(ANA, "insert into habit_checks (item_id, day, user_id) values ($1,$2,$3)", [id, await today(), ANA]);
    }
    await remind(18);
    expect(await bodyOf(ANA, "habits")).toBeUndefined();
    await remind(19);
    expect(await bodyOf(ANA, "habits")).toBe("Ainda falta marcar: Ler, Hoje vale.");
  });

  it("lembrete por hábito: na hora marcada, só se vale hoje e ainda não foi marcado", async () => {
    await subscribe(ANA, "a");
    const todayDay = await today();
    const daily = await item(ANA, "habit", "Meditar", { data: { reminder: "09:00" } });
    await item(ANA, "habit", "Sem lembrete");
    const habitTitles = async () =>
      (await queued(ANA)).filter((n) => n.title.startsWith("Hábito das")).map((n) => [n.title, n.body]);

    // Antes da hora e depois da janela de 1 hora: nada.
    await remind(8);
    expect(await habitTitles()).toEqual([]);
    await remind(11);
    expect(await habitTitles()).toEqual([]);
    // Na janela: um aviso, com o horário no título. Repetir não duplica.
    await remind(9);
    await remind(9);
    expect(await habitTitles()).toEqual([["Hábito das 9h", "Meditar"]]);
    expect((await queued(ANA)).find((n) => n.title === "Hábito das 9h")?.url).toBe("/hoje");

    // Já marcado hoje: não avisa.
    await admin("delete from notifications");
    await admin("insert into habit_checks (item_id, day, user_id) values ($1,$2,$3)", [daily, todayDay, ANA]);
    await remind(9);
    expect(await habitTitles()).toEqual([]);
  });

  it("lembrete por hábito respeita os dias da semana, a meta da semana e o prazo da meta", async () => {
    await subscribe(ANA, "a");
    const todayDay = await today();
    const dow = (await admin<{ d: number }>("select extract(dow from $1::date)::int d", [todayDay]))[0]!.d;
    const other = (dow + 3) % 7;
    await item(ANA, "habit", "Hoje vale", { data: { reminder: "10:00", weekdays: [dow] } });
    await item(ANA, "habit", "Hoje não vale", { data: { reminder: "10:00", weekdays: [other] } });
    const weekly = await item(ANA, "habit", "Meta cumprida", { data: { reminder: "10:00", times_per_week: 1 } });
    await admin("insert into habit_checks (item_id, day, user_id) values ($1,$2,$3)", [weekly, todayDay, ANA]);
    await item(ANA, "habit", "Meta encerrada", {
      data: { reminder: "10:00", tracker: { target: 5, start: "2020-01-01", end: "2020-12-31", mode: "each" } },
    });
    await item(ANA, "habit", "Meta em andamento", {
      data: { reminder: "10:00", tracker: { target: 5, start: "2026-01-01", end: "2027-12-31", mode: "each" } },
    });
    await remind(10);
    const bodies = (await queued(ANA)).filter((n) => n.title === "Hábito das 10h").map((n) => n.body).sort();
    expect(bodies).toEqual(["Hoje vale", "Meta em andamento"]);
  });

  it("lembrete por hábito: só vai para quem criou, e não sem aparelho nem com o tipo desligado", async () => {
    await item(ANA, "habit", "Sozinho", { data: { reminder: "07:00" } });
    await remind(7);
    expect(await queued(ANA)).toEqual([]);
    await subscribe(ANA, "a");
    await subscribe(BIA, "b");
    await admin("insert into notification_settings (user_id, types_off) values ($1, array['habits'])", [BIA]);
    await item(BIA, "habit", "Da Bia", { data: { reminder: "07:00" } });
    await remind(7);
    expect((await queued(ANA)).map((n) => n.body)).toEqual(["Sozinho"]);
    expect(await queued(BIA)).toEqual([]);
  });

  it("hábito pausado não avisa, nem no horário nem no resumo do dia", async () => {
    await subscribe(ANA, "a");
    const todayDay = await today();
    const around = async (days: number) =>
      (await admin<{ d: string }>("select ($1::date + $2::int)::text d", [todayDay, days]))[0]!.d;
    const pause = async (from: number, to: number) => ({ from: await around(from), to: await around(to) });
    await item(ANA, "habit", "Pausado", { due: null, data: { reminder: "09:00", pause: await pause(-1, 3) } });
    await item(ANA, "habit", "Pausa passou", { due: null, data: { reminder: "09:00", pause: await pause(-9, -2) } });
    await item(ANA, "habit", "Pausa futura", { due: null, data: { reminder: "09:00", pause: await pause(2, 5) } });
    await remind(9);
    expect((await queued(ANA)).filter((n) => n.title === "Hábito das 9h").map((n) => n.body).sort())
      .toEqual(["Pausa futura", "Pausa passou"]);
    await admin("delete from notifications");
    await remind(19);
    expect(await bodyOf(ANA, "habits")).toBe("Ainda falta marcar: Pausa passou, Pausa futura.");
  });

  it("a pausa só vale em hábito, com datas certas e no máximo 119 dias", async () => {
    const space = await personal(ANA);
    const insert = (kind: string, pause: unknown) =>
      h.as(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,$4,'private','x',$5)",
        [randomUUID(), space, ANA, kind, JSON.stringify({ pause })]).then(() => "ok", (e: Error) => e.message);
    expect(await insert("habit", { from: "2026-12-01", to: "2026-12-10" })).toBe("ok");
    expect(await insert("habit", { from: "2026-12-10", to: "2026-12-01" })).toMatch(/habit_pause_is_valid/);
    expect(await insert("habit", { from: "2026-12-01", to: "2027-05-01" })).toMatch(/habit_pause_is_valid/);
    expect(await insert("habit", { from: "2026-12-01" })).toMatch(/habit_pause_is_valid/);
    expect(await insert("habit", { from: "1/12", to: "2/12" })).toMatch(/habit_pause_is_valid/);
    expect(await insert("task", { from: "2026-12-01", to: "2026-12-10" })).toMatch(/habit_pause_is_valid/);
  });

  it("resumo do dia: opcional, à hora escolhida, positivo e só com o que há para contar", async () => {
    await subscribe(ANA, "a");
    const todayDay = await today();
    const doneTask = await item(ANA, "task", "Feita hoje", { due: 0 });
    await admin("update items set done_at = now() where id = $1", [doneTask]);
    await item(ANA, "task", "Para amanhã", { due: 1 });
    const habit = await item(ANA, "habit", "Meditar");
    await admin("insert into habit_checks (item_id, day, user_id) values ($1,$2,$3)", [habit, todayDay, ANA]);
    const summary = async (hour: number) => {
      await remind(hour);
      return (await admin<{ title: string; body: string; url: string }>(
        "select title, body, url from notifications where user_id=$1 and kind='day'", [ANA]));
    };

    // Começa desligado.
    expect(await summary(21)).toEqual([]);
    await settings(ANA, { day_summary_hour: 20 });
    expect(await summary(19)).toEqual([]);
    expect(await summary(20)).toEqual([
      { title: "Seu dia", body: "Hoje: 1 tarefa feita e 1 hábito marcado. Amanhã: 1 tarefa.", url: "/hoje" },
    ]);
    // Repetir não duplica.
    expect(await summary(21)).toHaveLength(1);

    // Só amanhã, sem nada feito: não menciona o que faltou.
    await admin("delete from notifications");
    await admin("update items set done_at = null, deleted_at = now() where id = $1", [doneTask]);
    await admin("delete from habit_checks");
    expect((await summary(20))[0]!.body).toBe("Amanhã: 1 tarefa.");

    // Sem nada para contar e com os avisos desligados: nada.
    await admin("delete from notifications");
    await admin("update items set deleted_at = now() where title = 'Para amanhã'");
    expect(await summary(20)).toEqual([]);
    await admin("update items set deleted_at = null where title = 'Para amanhã'");
    await settings(ANA, { enabled: false });
    expect(await summary(20)).toEqual([]);
  });

  it("o resumo do dia vale até a meia-noite, para o silêncio não deixá-lo velho", async () => {
    await subscribe(ANA, "a");
    await item(ANA, "task", "Para amanhã", { due: 1 });
    await settings(ANA, { day_summary_hour: 21, quiet_start: 21, quiet_end: 8 });
    await remind(21);
    expect(await deliverable(21)).toBe(0);
    expect(await deliverable(23)).toBe(0);
    const expires = (await admin<{ ok: boolean }>(
      "select expires_at = ((now() at time zone 'America/Sao_Paulo')::date + 1)::timestamp at time zone 'America/Sao_Paulo' as ok from notifications where kind='day'"))[0]!.ok;
    expect(expires).toBe(true);
  });

  it("só hábito tem lembrete, e o horário precisa ser HH:MM", async () => {
    const space = await personal(ANA);
    const insert = (kind: string, reminder: unknown) =>
      h.as(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,$4,'private','x',$5)",
        [randomUUID(), space, ANA, kind, JSON.stringify({ reminder })]).then(() => "ok", (e: Error) => e.message);
    expect(await insert("habit", "07:30")).toBe("ok");
    expect(await insert("habit", "7:30")).toMatch(/habit_reminder_is_valid/);
    expect(await insert("habit", "24:00")).toMatch(/habit_reminder_is_valid/);
    expect(await insert("habit", 730)).toMatch(/habit_reminder_is_valid/);
    expect(await insert("task", "07:30")).toMatch(/habit_reminder_is_valid|task_time_is_valid/);
  });

  it("resume listas longas", async () => {
    await subscribe(ANA, "a");
    for (const title of ["A", "B", "C", "D", "E"]) await item(ANA, "task", title);
    await remind(9);
    expect(await bodyOf(ANA, "tasks")).toBe("5 tarefas para hoje: A, B, C e mais 2.");
  });
});

describe("silêncio", () => {
  it("segura das 22h às 8h por padrão e respeita o horário escolhido", async () => {
    await subscribe(ANA, "a");
    await item(ANA, "task", "Tarefa");
    await remind(9);
    expect([await deliverable(7), await deliverable(8), await deliverable(21), await deliverable(22)]).toEqual([0, 1, 1, 0]);
    await settings(ANA, { quiet_start: 12, quiet_end: 14 });
    expect([await deliverable(11), await deliverable(12), await deliverable(13), await deliverable(14)]).toEqual([1, 0, 0, 1]);
    await settings(ANA, { quiet_start: 5, quiet_end: 5 });
    expect(await deliverable(23)).toBe(1);
  });
});

describe("acontecimentos", () => {
  const mission = () => value<string>(ANA, "select create_mission($1,$2,'Arrumar',5,'daily')", [randomUUID(), lia]);

  it("missão marcada avisa os outros responsáveis, uma vez só, e de novo depois de refazer", async () => {
    for (const [user, name] of [[ANA, "a"], [BIA, "b"], [TIO, "c"]] as const) await subscribe(user, name);
    const id = await mission();
    await h.as(ANA, "select submit_mission($1, true)", [id]);
    expect(await queued(ANA)).toEqual([]);
    expect(await queued(TIO)).toEqual([]);
    expect(await bodyOf(BIA, "missions")).toBe("Lia marcou “Arrumar”. Aguardando a sua aprovação.");
    await h.as(ANA, "select submit_mission($1, false)", [id]);
    await h.as(ANA, "select submit_mission($1, true)", [id]);
    expect(await queued(BIA)).toHaveLength(1);
    await admin("update notifications set sent_at = now()");
    await h.as(BIA, "select return_mission($1,$2)", [id, await today()]);
    await h.as(ANA, "select submit_mission($1, true)", [id]);
    expect(await admin("select 1 from notifications where user_id=$1 and sent_at is null", [BIA])).toHaveLength(1);
    await h.as(BIA, "select delete_mission($1)", [id]);
  });

  it("do aparelho da criança, avisa todos os responsáveis; decidida, não envia mais", async () => {
    await subscribe(ANA, "a");
    await subscribe(BIA, "b");
    const id = await mission();
    const code = await value<string>(ANA, "select create_kids_pairing($1)", [lia]);
    const token = await value<string>(null, "select pair_kids_device($1)", [code]);
    // Os testes de RLS deixam a sessão anterior configurada: sem conta, de verdade.
    await h.as(null, "select kids_device_submit($1,$2,true)", [token, id]);
    expect([(await queued(ANA)).length, (await queued(BIA)).length]).toEqual([1, 1]);
    expect(await deliverable(12)).toBe(2);
    await h.as(ANA, "select approve_mission($1,$2)", [id, await today()]);
    expect(await deliverable(12)).toBe(0);
    await h.as(ANA, "select delete_mission($1)", [id]);
  });

  it("convite aceito avisa quem convidou", async () => {
    await subscribe(ANA, "a");
    const couple = await value<string>(ANA, "select create_couple_space()");
    const code = await value<string>(ANA, "select create_invite($1)", [couple]);
    await h.as(BIA, "select accept_invite($1)", [code]);
    expect(await queued(ANA)).toEqual([
      { kind: "invites", title: "Convite aceito", body: "Bia entrou no seu Casal.", url: "/espacos" },
    ]);
    await admin("delete from spaces where id=$1", [couple]);
  });

  it("acerto avisa a outra pessoa", async () => {
    const couple = await value<string>(ANA, "select create_couple_space()");
    await h.as(BIA, "select accept_invite($1)", [await value<string>(ANA, "select create_invite($1)", [couple])]);
    await subscribe(ANA, "a");
    await subscribe(BIA, "b");
    await settings(BIA, { show_values: true });
    await h.db.query("select set_config('request.jwt.claim.sub', $1, false)", [ANA]);
    await admin(
      "insert into couple_settlements (space_id, month, from_user, to_user, amount_cents) values ($1,'2026-11-01',$2,$3,3000)",
      [couple, BIA, ANA]);
    expect(await queued(ANA)).toEqual([]);
    expect(await bodyOf(BIA, "settlements")).toBe("Ana marcou o acerto de 11/2026 como feito. Valor: R$ 30,00.");
    await admin("delete from couple_settlements where space_id=$1", [couple]);
    expect(await deliverable(12)).toBe(0);
    await admin("delete from spaces where id=$1", [couple]);
  });
});

describe("entrega", () => {
  type Claimed = { id: string; title: string; subscriptions: { endpoint: string }[] };
  const claim = (secret = SECRET) => value<Claimed[]>(null, "select claim_notifications($1)", [secret]);

  it("só com o segredo, e quem tem conta não chama", async () => {
    await expect(claim("errado")).rejects.toThrow("invalid_secret");
    await expect(h.as(null, "select finish_notifications('errado','{}','{}')")).rejects.toThrow("invalid_secret");
    await expect(h.as(ANA, "select claim_notifications($1)", [SECRET])).rejects.toThrow(/permission denied/);
    for (const sql of ["select * from notifications", "select * from app_secrets", "select * from push_subscriptions",
      "select dispatch_tick()", "select enqueue_reminders(now())", "select require_dispatch_secret('x')"]) {
      await expect(h.as(null, sql), sql).rejects.toThrow(/permission denied/);
    }
    await expect(h.as(ANA, "select * from notifications")).rejects.toThrow(/permission denied/);
  });

  it("não entrega duas vezes, tenta de novo até 3 vezes e apaga o endereço que sumiu", async () => {
    await subscribe(ANA, "a");
    await subscribe(ANA, "velho");
    // Sem silêncio e com os lembretes desde cedo: o teste vale em qualquer hora.
    await settings(ANA, { quiet_start: 0, quiet_end: 0, reminder_hour: 0, habit_hour: 23 });
    await item(ANA, "task", "Tarefa");
    const first = await claim();
    expect(first.map((n) => n.title)).toEqual(["Tarefas de hoje"]);
    expect(first[0]!.subscriptions).toHaveLength(2);
    expect(await claim()).toEqual([]);
    for (let attempt = 2; attempt <= 3; attempt++) {
      await admin("update notifications set claimed_at = now() - interval '11 minutes'");
      expect(await claim()).toHaveLength(1);
    }
    await admin("update notifications set claimed_at = now() - interval '11 minutes'");
    expect(await claim()).toEqual([]);
    await h.as(null, "select finish_notifications($1,$2,$3)", [SECRET, [first[0]!.id], [endpoint("velho")]]);
    expect(await admin("select 1 from notifications where sent_at is not null")).toHaveLength(1);
    expect(await admin("select endpoint from push_subscriptions")).toEqual([{ endpoint: endpoint("a") }]);
  });
});
