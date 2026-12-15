import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const KEY = "B".repeat(87);

let h: Awaited<ReturnType<typeof createDatabase>>;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const subscribe = (user: string, name: string) =>
  h.as(user, "select save_push_subscription($1,$2,$3)", [`https://fcm.googleapis.com/fcm/send/${name}`, KEY, "a".repeat(22)]);
/** Registra um cronômetro que acaba daqui a `seconds` segundos. */
const register = (user: string, id: string, seconds: number, title = "Bolo · Forno") =>
  h.as(user, "select register_recipe_timer($1, $2, now() + make_interval(secs => $3))", [id, title, seconds]);
/** Roda a conta de quem venceu como se já tivessem passado `after` segundos. */
const dueAfter = async (after: number) =>
  (await admin<{ n: number }>("select enqueue_due_timers(now() + make_interval(secs => $1)) as n", [after]))[0]!.n;
const queued = (user: string) =>
  admin<{ kind: string; title: string; body: string; url: string }>(
    "select kind, title, body, url from notifications where user_id = $1 and kind = 'timers' order by created_at", [user]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

beforeEach(async () => {
  await admin("delete from recipe_timers");
  await admin("delete from notifications");
  await admin("delete from push_subscriptions");
  await admin("delete from notification_settings");
  await subscribe(ANA, "ana1");
});

describe("registrar e cancelar", () => {
  it("só quem tem sessão registra, e só cronômetros que ainda vão acabar, em até 24 horas", async () => {
    await expect(h.as(null, "select register_recipe_timer('a','x', now() + interval '1 minute')")).rejects.toThrow(/permission denied/);
    await expect(register(ANA, "a", -5)).rejects.toThrow(/invalid_timer/);
    await expect(register(ANA, "a", 25 * 3600 + 60)).rejects.toThrow(/invalid_timer/);
    await expect(register(ANA, "a", 24 * 3600)).resolves.toBeTruthy();
  });

  it("título e id vazios ou enormes são recusados", async () => {
    await expect(register(ANA, "a", 60, "   ")).rejects.toThrow(/check constraint/);
    await expect(register(ANA, "a", 60, "x".repeat(121))).rejects.toThrow(/check constraint/);
    await expect(register(ANA, "x".repeat(121), 60)).rejects.toThrow(/check constraint/);
    await expect(register(ANA, "", 60)).rejects.toThrow(/check constraint/);
  });

  it("registrar de novo o mesmo reinicia, sem duplicar", async () => {
    await register(ANA, "a", 60);
    await register(ANA, "a", 600, "Bolo · Massa");
    const rows = await admin<{ title: string; secs: number }>("select title, round(extract(epoch from ends_at - now()))::int secs from recipe_timers");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.title).toBe("Bolo · Massa");
    expect(rows[0]!.secs).toBeGreaterThan(590);
  });

  it("no máximo 8 esperando: saem os que acabam mais longe", async () => {
    for (let n = 1; n <= 9; n++) await register(ANA, `t${n}`, n * 60);
    const ids = (await admin<{ id: string }>("select id from recipe_timers order by ends_at")).map((r) => r.id);
    expect(ids).toEqual(["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8"]);
  });

  it("cancelar tira só o da própria pessoa", async () => {
    await subscribe(BIA, "bia1");
    await register(ANA, "a", 60);
    await register(BIA, "a", 60);
    await h.as(BIA, "select cancel_recipe_timer('a')");
    expect(await admin("select user_id from recipe_timers")).toEqual([{ user_id: ANA }]);
    await h.as(ANA, "select cancel_recipe_timer('a')");
    expect(await admin("select 1 from recipe_timers")).toEqual([]);
  });

  it("ninguém lê nem escreve a tabela direto", async () => {
    await register(ANA, "a", 60);
    await expect(h.as(ANA, "select * from recipe_timers")).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "delete from recipe_timers")).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "select enqueue_due_timers()")).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "select timers_tick()")).rejects.toThrow(/permission denied/);
  });
});

describe("avisar quando acaba", () => {
  it("só 3 segundos depois do fim: quem está com o app aberto toca sozinho e cancela antes", async () => {
    await register(ANA, "a", 60);
    expect(await dueAfter(60)).toBe(0); // acabou agora
    expect(await dueAfter(62)).toBe(0); // 2 s depois ainda espera
    expect(await dueAfter(64)).toBe(1);
    expect(await queued(ANA)).toEqual([{ kind: "timers", title: "O cronômetro acabou", body: "Bolo · Forno", url: "/listas" }]);
  });

  it("cancelado antes não avisa", async () => {
    await register(ANA, "a", 60);
    await h.as(ANA, "select cancel_recipe_timer('a')");
    expect(await dueAfter(70)).toBe(0);
    expect(await queued(ANA)).toEqual([]);
  });

  it("avisa uma vez só, mesmo se a conta rodar de novo", async () => {
    await register(ANA, "a", 60);
    expect(await dueAfter(70)).toBe(1);
    expect(await dueAfter(75)).toBe(0);
    expect(await queued(ANA)).toHaveLength(1);
  });

  it("vários cronômetros avisam cada um com o seu título", async () => {
    await register(ANA, "a", 60, "Bolo · Forno");
    await register(ANA, "b", 90, "Molho · Fogo baixo");
    expect(await dueAfter(100)).toBe(2);
    expect((await queued(ANA)).map((n) => n.body).sort()).toEqual(["Bolo · Forno", "Molho · Fogo baixo"]);
  });

  it("o que venceu há mais de 15 minutos já não vale: não avisa, e não fica pendente", async () => {
    await register(ANA, "a", 60);
    expect(await dueAfter(60 + 16 * 60)).toBe(0);
    expect(await queued(ANA)).toEqual([]);
    expect(await admin("select 1 from recipe_timers where sent_at is null")).toEqual([]);
  });

  it("registrar de novo depois de avisado avisa de novo", async () => {
    await register(ANA, "a", 60);
    await dueAfter(70);
    // Reiniciar o mesmo cronômetro (agora para daqui a 2 minutos) é outro horário, então outro aviso.
    await register(ANA, "a", 120);
    expect(await dueAfter(130)).toBe(1);
    expect(await queued(ANA)).toHaveLength(2);
  });

  it("sem aparelho inscrito, ou com o tipo desligado, não vira aviso", async () => {
    await register(BIA, "x", 60); // Bia nunca ligou os avisos
    await h.as(ANA, "insert into notification_settings (user_id, types_off) values ($1, array['timers'])", [ANA]);
    await register(ANA, "a", 60);
    expect(await dueAfter(70)).toBe(2); // saem da lista...
    expect(await queued(BIA)).toEqual([]); // ...mas ninguém recebe
    expect(await queued(ANA)).toEqual([]);
  });

  it("o tipo novo é aceito nas preferências", async () => {
    await h.as(ANA, "insert into notification_settings (user_id, types_off) values ($1, array['timers','bills'])", [ANA]);
    await expect(h.as(ANA, "update notification_settings set types_off = array['inventado'] where user_id = $1", [ANA])).rejects.toThrow(/check constraint/);
  });
});

describe("silêncio (RN-111) e cronômetros (RN-212)", () => {
  /** 23h30 em São Paulo, dentro do silêncio padrão (22h às 8h). */
  const night = async () =>
    (await admin<{ t: string }>("select ((((now() at time zone 'America/Sao_Paulo')::date) + time '23:30') at time zone 'America/Sao_Paulo')::text t"))[0]!.t;
  const deliverable = async (when: string) =>
    (await admin<{ kind: string }>(
      "select n.kind from notifications n where n.id in (select deliverable_notifications($1::timestamptz)) order by n.kind", [when])).map((r) => r.kind);

  it("de noite, o cronômetro sai e os outros avisos esperam o silêncio acabar", async () => {
    const when = await night();
    await admin("select queue_notification($1, 'timers', 'k1', 'O cronômetro acabou', 'Bolo', '/listas', $2::timestamptz + interval '15 minutes')", [ANA, when]);
    await admin("select queue_notification($1, 'tasks', 'k2', 'Tarefa', 'Regar', '/tarefas', $2::timestamptz + interval '1 hour')", [ANA, when]);
    expect(await deliverable(when)).toEqual(["timers"]);
  });

  it("de dia, os dois saem", async () => {
    const noon = (await admin<{ t: string }>("select ((((now() at time zone 'America/Sao_Paulo')::date) + time '12:00') at time zone 'America/Sao_Paulo')::text t"))[0]!.t;
    await admin("select queue_notification($1, 'timers', 'k1', 'O cronômetro acabou', 'Bolo', '/listas', $2::timestamptz + interval '15 minutes')", [ANA, noon]);
    await admin("select queue_notification($1, 'tasks', 'k2', 'Tarefa', 'Regar', '/tarefas', $2::timestamptz + interval '1 hour')", [ANA, noon]);
    expect(await deliverable(noon)).toEqual(["tasks", "timers"]);
  });

  it("avisos desligados por completo continuam sem sair, cronômetro ou não", async () => {
    const when = await night();
    await admin("insert into notification_settings (user_id, enabled) values ($1, false)", [ANA]);
    await admin("insert into notifications (user_id, kind, dedupe_key, title, body, url, expires_at) values ($1,'timers','k','t','b','/listas', $2::timestamptz + interval '15 minutes')", [ANA, when]);
    expect(await deliverable(when)).toEqual([]);
  });
});
