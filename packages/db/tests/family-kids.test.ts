import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { missionPeriod } from "../../core/src/kids";
import { createDatabase } from "./harness";

const MAE = "00000000-0000-0000-0000-00000000000a";
const PAI = "00000000-0000-0000-0000-00000000000b";
const TIO = "00000000-0000-0000-0000-00000000000c";
const FORA = "00000000-0000-0000-0000-00000000000d";

let h: Awaited<ReturnType<typeof createDatabase>>;
let family: string;
let alice: string;

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const invite = (host: string, role = "member", space = family) =>
  value<string>(host, "select create_invite($1,$2)", [space, role]);
const join = async (host: string, guest: string, role = "member") =>
  h.as(guest, "select accept_invite($1)", [await invite(host, role)]);
const roleOf = async (user: string) =>
  (await admin<{ role: string }>("select role from space_members where space_id = $1 and user_id = $2 and left_at is null", [family, user]))[0]?.role;

const mission = (points: number, recurrence = "daily", user = MAE, child = alice, op = randomUUID()) =>
  value<string>(user, "select create_mission($1,$2,'Missão',$3,$4)", [op, child, points, recurrence]);
const submit = (id: string, done = true, user = MAE) => h.as(user, "select submit_mission($1,$2)", [id, done]);
const periodOf = async (id: string) =>
  (await admin<{ period: string }>("select period::text from mission_checks where mission_id = $1 order by submitted_at desc limit 1", [id]))[0]!.period;
const approve = async (id: string, user = MAE) =>
  value<number>(user, "select approve_mission($1,$2)", [id, await periodOf(id)]);
const points = async (child = alice) =>
  Number((await admin<{ n: number }>("select coalesce(sum(delta),0)::int as n from point_ledger where member_id = $1", [child]))[0]!.n);

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[MAE, "Mãe"], [PAI, "Pai"], [TIO, "Tio"], [FORA, "Fora"]] as const) {
    await h.createUser(id, name);
  }
  family = await value<string>(MAE, "select create_family_space()");
});

describe("família", () => {
  it("criar duas vezes devolve o mesmo espaço, sem limite de duas pessoas", async () => {
    expect(await value(MAE, "select create_family_space()")).toBe(family);
    await join(MAE, PAI, "guardian");
    await join(MAE, TIO);
    expect([await roleOf(MAE), await roleOf(PAI), await roleOf(TIO)]).toEqual(["owner", "guardian", "member"]);
  });

  it("o convite diz o papel antes do aceite", async () => {
    const code = await invite(MAE, "guardian");
    expect(await rows(FORA, "select space_kind, invite_role from preview_invite($1)", [code])).toEqual([{ space_kind: "family", invite_role: "guardian" }]);
  });

  it("responsável convida membro, mas só o Dono convida responsável; membro não convida", async () => {
    await expect(invite(PAI, "member")).resolves.toMatch(/^AUR-/);
    await expect(invite(PAI, "guardian")).rejects.toThrow("cannot_invite");
    await expect(invite(TIO)).rejects.toThrow("cannot_invite");
    await expect(invite(FORA)).rejects.toThrow("cannot_invite");
    await expect(invite(MAE, "owner")).rejects.toThrow("cannot_invite");
  });

  it("item vai e volta entre Só você e Família", async () => {
    const personal = await value<string>(MAE, "select id from spaces where kind = 'personal'");
    const id = randomUUID();
    await h.as(MAE, "insert into items (id, space_id, owner_id, kind, title) values ($1,$2,$3,'task','Médico')", [id, personal, MAE]);
    expect(await value(MAE, "select move_item_to($1,'family')", [id])).toBe(true);
    expect(await rows(TIO, "select 1 from items where id = $1", [id])).toHaveLength(1);
    expect(await value(TIO, "select move_item_to($1,'personal')", [id])).toBe(false);
    expect(await value(MAE, "select move_item_to($1,'couple')", [id])).toBe(false); // não tem casal
    expect(await value(MAE, "select move_item_to($1,'outro')", [id])).toBe(false);
    expect(await value(MAE, "select move_item_to($1,'personal')", [id])).toBe(true);
    expect(await rows(TIO, "select 1 from items where id = $1", [id])).toEqual([]);
  });

  it("a saída genérica antiga não pode mais ser chamada", async () => {
    await expect(h.as(MAE, "select leave_space($1)", [family])).rejects.toThrow(/permission denied/);
  });
});

describe("perfil de criança", () => {
  it("exige consentimento e um nome", async () => {
    await expect(h.as(MAE, "select add_child($1,'Alice',false)", [family])).rejects.toThrow("consent_required");
    await expect(h.as(MAE, "select add_child($1,'  ',true)", [family])).rejects.toThrow("invalid_name");
    await expect(h.as(TIO, "select add_child($1,'Alice',true)", [family])).rejects.toThrow("guardian_only");
    await expect(h.as(FORA, "select add_child($1,'Alice',true)", [family])).rejects.toThrow("guardian_only");
  });

  it("registra quem consentiu e quando, sem conta nem e-mail", async () => {
    alice = await value<string>(MAE, "select add_child($1,'Alice',true)", [family]);
    expect(await admin("select user_id, display_name, role, consent_by, guardian_consent_at is not null as consent from space_members where id = $1", [alice]))
      .toEqual([{ user_id: null, display_name: "Alice", role: "dependent", consent_by: MAE, consent: true }]);
  });
});

describe("missões e pontos", () => {
  it("nada de missão ou ponto é gravado direto", async () => {
    await expect(h.as(MAE, "insert into items (space_id, owner_id, kind, visibility, title) values ($1,$2,'kid_mission','shared','x')", [family, MAE])).rejects.toThrow(/row-level security/);
    const id = await mission(10);
    const changed = await h.as(MAE, "update items set data = '{\"points\":1000}' where id = $1", [id]);
    expect(changed.affectedRows).toBe(0);
    await expect(h.as(MAE, "insert into mission_checks (mission_id, period, status) values ($1,'2026-01-01','approved')", [id])).rejects.toThrow(/permission denied/);
    await expect(h.as(MAE, "insert into point_ledger (space_id, member_id, delta, reason) values ($1,$2,99,'x')", [family, alice])).rejects.toThrow(/permission denied/);
  });

  it("criar de novo com a mesma operação não duplica; valores fora do limite são recusados", async () => {
    const op = randomUUID();
    expect(await mission(5, "daily", MAE, alice, op)).toBe(await mission(5, "daily", MAE, alice, op));
    await expect(mission(101)).rejects.toThrow("invalid_points");
    await expect(mission(-1)).rejects.toThrow("invalid_points");
    await expect(mission(1, "mensal")).rejects.toThrow("invalid_recurrence");
  });

  it("só responsável cria, marca, aprova e devolve", async () => {
    const id = await mission(10);
    await expect(mission(10, "daily", TIO)).rejects.toThrow("child_not_found");
    await expect(submit(id, true, TIO)).rejects.toThrow("guardian_only");
    await submit(id, true, PAI);
    await expect(approve(id, TIO)).rejects.toThrow("guardian_only");
    await expect(approve(id, FORA)).rejects.toThrow();
  });

  it("aprovar dá os pontos uma única vez, e a obrigação não vale pontos", async () => {
    const before = await points();
    const extra = await mission(10);
    await submit(extra);
    await submit(extra);
    expect(await approve(extra, PAI)).toBe(10);
    expect(await approve(extra, MAE)).toBe(0);
    await submit(extra, false); // aprovada não é desmarcada
    expect(await points()).toBe(before + 10);

    const duty = await mission(0);
    await submit(duty);
    expect(await approve(duty)).toBe(0);
    expect(await points()).toBe(before + 10);
  });

  it("não aprova o que não foi marcado; devolver não pune e permite marcar de novo", async () => {
    const id = await mission(5);
    await expect(h.as(MAE, "select approve_mission($1, current_date)", [id])).rejects.toThrow("mission_not_pending");
    await submit(id);
    const period = await periodOf(id);
    await h.as(MAE, "select return_mission($1,$2,'Falta guardar os lápis')", [id, period]);
    expect(await rows(MAE, "select status, note from mission_checks where mission_id = $1", [id])).toEqual([{ status: "returned", note: "Falta guardar os lápis" }]);
    await expect(approve(id)).rejects.toThrow("mission_not_pending");
    await submit(id);
    expect(await rows(MAE, "select status, note from mission_checks where mission_id = $1", [id])).toEqual([{ status: "pending", note: null }]);
    await submit(id, false);
    expect(await rows(MAE, "select 1 from mission_checks where mission_id = $1", [id])).toEqual([]);
  });

  it("respeita o teto diário de 30 pontos", async () => {
    for (let i = 0; i < 3; i++) {
      const id = await mission(15, "once");
      await submit(id);
      await approve(id);
    }
    expect(await points()).toBe(30);
  });

  it("a semanal vale para a semana inteira, a partir de segunda", async () => {
    const id = await mission(1, "weekly");
    await submit(id);
    expect(new Date(`${await periodOf(id)}T12:00:00Z`).getUTCDay()).toBe(1);
  });
});

describe("recompensas", () => {
  let movie: string;
  let money: string;
  const redeem = (reward: string, op = randomUUID(), user = MAE) =>
    h.as(user, "select redeem_reward($1,$2,$3)", [op, alice, reward]);

  beforeAll(async () => {
    movie = await value<string>(MAE, "insert into rewards (space_id, title, cost) values ($1,'Escolher o filme',20) returning id", [family]);
    money = await value<string>(PAI, "insert into rewards (space_id, title, cost, money_cents) values ($1,'Mesada extra',10,500) returning id", [family]);
  });

  it("só responsável cria; a família vê; quem é de fora não", async () => {
    await expect(h.as(TIO, "insert into rewards (space_id, title, cost) values ($1,'x',1)", [family])).rejects.toThrow(/row-level security/);
    expect(await rows(TIO, "select 1 from rewards")).toHaveLength(2);
    expect(await rows(FORA, "select 1 from rewards")).toEqual([]);
  });

  it("troca uma vez só e nunca deixa o saldo negativo", async () => {
    const op = randomUUID();
    await redeem(movie, op);
    await redeem(movie, op);
    expect(await points()).toBe(10);
    await expect(redeem(movie)).rejects.toThrow("insufficient_points");
    await expect(redeem(money, randomUUID(), TIO)).rejects.toThrow("child_not_found");
  });

  it("dinheiro vira crédito anotado, marcado como pago uma vez", async () => {
    await redeem(money);
    const [credit] = await rows<{ id: string; cents: number; paid: boolean }>(MAE, "select id, money_cents::int as cents, paid_at is not null as paid from point_ledger where money_cents > 0");
    expect(credit).toMatchObject({ cents: 500, paid: false });
    await expect(h.as(TIO, "select mark_credit_paid($1)", [credit!.id])).rejects.toThrow("credit_not_found");
    await h.as(PAI, "select mark_credit_paid($1)", [credit!.id]);
    await expect(h.as(PAI, "select mark_credit_paid($1)", [credit!.id])).rejects.toThrow("credit_not_found");
  });
});

describe("PIN", () => {
  const check = (pin: string, user = MAE) => value<string>(user, "select check_kids_pin($1)", [pin]);

  it("aceita só 4 números e ninguém lê o que foi guardado", async () => {
    expect(await check("1234")).toBe("no_pin");
    for (const bad of ["123", "12345", "abcd"]) {
      await expect(h.as(MAE, "select set_kids_pin($1)", [bad])).rejects.toThrow("invalid_pin");
    }
    await h.as(MAE, "select set_kids_pin('4821')");
    expect(await value(MAE, "select has_kids_pin()")).toBe(true);
    expect(await value(PAI, "select has_kids_pin()")).toBe(false);
    await expect(h.as(MAE, "select * from kids_pins")).rejects.toThrow(/permission denied/);
    await expect(h.as(MAE, "select pin_hash_of('a','b')")).rejects.toThrow(/permission denied/);
    expect((await admin<{ hash: string }>("select hash from kids_pins"))[0]!.hash).not.toContain("4821");
  });

  it("5 erros bloqueiam por 15 minutos, até para o PIN certo", async () => {
    expect(await check("4821")).toBe("ok");
    for (let i = 0; i < 4; i++) expect(await check("0000")).toBe("wrong");
    expect(await check("0000")).toBe("locked");
    expect(await check("4821")).toBe("locked");
    await h.db.query("update kids_pins set locked_until = now() - interval '1 second'");
    expect(await check("4821")).toBe("ok");
  });
});

describe("saídas e exclusões", () => {
  it("remover a criança apaga missões, registros, pontos e o perfil", async () => {
    const bruno = await value<string>(MAE, "select add_child($1,'Bruno',true)", [family]);
    const id = await mission(5, "daily", MAE, bruno);
    await submit(id);
    await expect(h.as(TIO, "select remove_child($1)", [bruno])).rejects.toThrow("child_not_found");
    await h.as(PAI, "select remove_child($1)", [bruno]);
    const left = await admin<{ n: number }>(
      "select ((select count(*) from space_members where id = $1) + (select count(*) from items where data->>'member_id' = $1::text) + (select count(*) from mission_checks where mission_id = $2) + (select count(*) from point_ledger where member_id = $1))::int as n",
      [bruno, id]);
    expect(left[0]!.n).toBe(0);
  });

  it("só o Dono remove um adulto, e nunca a si ou uma criança por esse caminho", async () => {
    const memberId = async (user: string) => (await admin<{ id: string }>("select id from space_members where space_id = $1 and user_id = $2", [family, user]))[0]!.id;
    await expect(h.as(PAI, "select remove_family_member($1)", [await memberId(TIO)])).rejects.toThrow("cannot_remove");
    await expect(h.as(MAE, "select remove_family_member($1)", [await memberId(MAE)])).rejects.toThrow("cannot_remove");
    await expect(h.as(MAE, "select remove_family_member($1)", [alice])).rejects.toThrow("cannot_remove");
    await h.as(MAE, "select remove_family_member($1)", [await memberId(TIO)]);
    expect(await roleOf(TIO)).toBeUndefined();
  });

  it("quando a dona exclui a conta, o responsável assume com as missões e as crianças", async () => {
    await join(MAE, TIO); // entrou depois do Pai, que é Responsável
    const id = await mission(3);
    await h.as(MAE, "select delete_my_account()");
    expect(await roleOf(PAI)).toBe("owner");
    expect(await admin("select owner_id from items where id = $1", [id])).toEqual([{ owner_id: null }]);
    expect(await admin("select consent_by, display_name from space_members where id = $1", [alice])).toEqual([{ consent_by: null, display_name: "Alice" }]);
    await submit(id, true, PAI);
    expect(await approve(id, PAI)).toBe(0); // teto do dia já usado
    expect(await admin("select 1 from kids_pins")).toEqual([]);
  });

  it("quando o último adulto sai, o espaço e tudo das crianças é apagado", async () => {
    await h.as(TIO, "select leave_family($1)", [family]);
    await h.as(PAI, "select leave_family($1)", [family]);
    const left = await admin<{ n: number }>(
      "select ((select count(*) from spaces where id = $1) + (select count(*) from space_members where space_id = $1) + (select count(*) from items where space_id = $1) + (select count(*) from point_ledger) + (select count(*) from rewards))::int as n",
      [family]);
    expect(left[0]!.n).toBe(0);
  });

  it("não troca de família enquanto a atual tem crianças", async () => {
    const mine = await value<string>(FORA, "select create_family_space()");
    await h.as(FORA, "select add_child($1,'Caio',true)", [mine]);
    const other = await value<string>(PAI, "select create_family_space()");
    const code = await invite(PAI, "member", other);
    await expect(h.as(FORA, "select accept_invite($1)", [code])).rejects.toThrow("already_in_family");
  });
});

describe("período da missão", () => {
  it("o app e o banco calculam igual", async () => {
    for (const day of ["2026-11-23", "2026-11-28", "2026-11-29", "2027-01-01", "2028-02-29"]) {
      for (const recurrence of ["daily", "weekly", "once"] as const) {
        const [row] = await admin<{ p: string }>("select mission_period($1,$2)::text as p", [recurrence, day]);
        expect(row!.p, `${recurrence} ${day}`).toBe(missionPeriod(recurrence, day));
      }
    }
  });
});
