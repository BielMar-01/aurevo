import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const MAE = "00000000-0000-0000-0000-00000000000a";
const PAI = "00000000-0000-0000-0000-00000000000b";
const TIO = "00000000-0000-0000-0000-00000000000c";
const FORA = "00000000-0000-0000-0000-00000000000d";
const SOLO = "00000000-0000-0000-0000-00000000000e";

let h: Awaited<ReturnType<typeof createDatabase>>;
let family: string;
let lia: string;
let bia: string;

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string | null, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const one = async <T>(sql: string, params: unknown[] = []) =>
  Object.values((await admin<Record<string, T>>(sql, params))[0] ?? {})[0] as T;

const invite = (host: string, role = "member", space = family) =>
  value<string>(host, "select create_invite($1,$2)", [space, role]);
const join = async (host: string, guest: string, role = "member", space = family) =>
  h.as(guest, "select accept_invite($1)", [await invite(host, role, space)]);
const memberId = (user: string, space = family) =>
  one<string>("select id from space_members where space_id = $1 and user_id = $2", [space, user]);
const roleOf = (user: string) =>
  one<string>("select role from space_members where space_id = $1 and user_id = $2 and left_at is null", [family, user]);
const personalOf = (user: string) =>
  one<string>("select id from spaces where owner_id = $1 and kind = 'personal'", [user]);
const today = () => one<string>("select (now() at time zone 'America/Sao_Paulo')::date::text");
const daysAgo = (n: number) =>
  one<string>("select ((now() at time zone 'America/Sao_Paulo')::date - $1::int)::text", [n]);

const account = async (user: string, kind: string) => {
  const id = randomUUID();
  await h.as(user, "insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$2,$3,$4,100000)",
    [id, user, `${kind}-${id.slice(0, 4)}`, kind]);
  return id;
};
const bill = async (user: string, title: string) => {
  const id = randomUUID();
  await h.as(user, `insert into items (id, space_id, owner_id, kind, title, due_at, data)
    values ($1,$2,$3,'bill',$4,now(),'{"amount_cents":12000,"category":"Moradia"}')`, [id, await personalOf(user), user, title]);
  return id;
};
const goal = async (user: string, name: string, monthly = 5000) => {
  const id = randomUUID();
  await h.as(user, "insert into goals (id, owner_id, name, target_cents, monthly_cents) values ($1,$2,$3,100000,$4)", [id, user, name, monthly]);
  return id;
};
const mission = (points = 5, recurrence = "daily", child = lia) =>
  value<string>(MAE, "select create_mission($1,$2,'Missão',$3,$4)", [randomUUID(), child, points, recurrence]);
const checks = (id: string) =>
  admin<{ period: string; status: string }>("select period::text, status from mission_checks where mission_id = $1 order by period", [id]);

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[MAE, "Mãe"], [PAI, "Pai"], [TIO, "Tio"], [FORA, "Fora"], [SOLO, "Solo"]] as const) {
    await h.createUser(id, name);
  }
  family = await value<string>(MAE, "select create_family_space()");
  await join(MAE, PAI, "guardian");
  await join(MAE, TIO);
  lia = await value<string>(MAE, "select add_child($1,'Lia',true)", [family]);
  bia = await value<string>(MAE, "select add_child($1,'Bia',true)", [family]);
});

describe("dinheiro da família", () => {
  it("conta da família: os adultos veem, quem paga é escolhido e qualquer um paga, sem acerto", async () => {
    const id = await bill(MAE, "Luz da casa");
    expect(await value(TIO, "select share_bill($1, true, 'family')", [id])).toBe(false);
    expect(await value(MAE, "select share_bill($1, true, 'family')", [id])).toBe(true);
    expect(await rows(TIO, "select data->>'payer' as payer from items where id = $1", [id])).toEqual([{ payer: MAE }]);
    expect(await rows(FORA, "select 1 from items where id = $1", [id])).toEqual([]);
    await h.as(PAI, "update items set data = jsonb_set(data, '{payer}', to_jsonb($2::text)) where id = $1", [id, TIO]);
    await expect(h.as(PAI, "update items set data = jsonb_set(data, '{payer}', to_jsonb($2::text)) where id = $1", [id, FORA])).rejects.toThrow("invalid_payer");
    const wallet = await account(PAI, "checking");
    const paid = await value<string>(PAI, "select pay_bill($1,$2,$3)", [id, wallet, await today()]);
    expect(await admin("select owner_id, couple_space_id from transactions where id = $1", [paid]))
      .toEqual([{ owner_id: PAI, couple_space_id: null }]);
    expect(await rows(MAE, "select 1 from transactions where id = $1", [paid])).toEqual([]);
  });

  it("não troca direto de um espaço compartilhado para outro, e a chamada antiga segue valendo", async () => {
    const couple = await value<string>(MAE, "select create_couple_space()");
    const id = await bill(MAE, "Água");
    expect(await value(MAE, "select share_bill($1, true)", [id])).toBe(true);
    expect(await value(MAE, "select share_bill($1, true, 'family')", [id])).toBe(false);
    expect(await value(MAE, "select share_bill($1, false)", [id])).toBe(true);
    expect(await value(MAE, "select share_bill($1, true, 'family')", [id])).toBe(true);
    expect(await value(MAE, "select share_bill($1, true, 'personal')", [id])).toBe(false);
    await admin("delete from spaces where id = $1", [couple]);
  });

  it("meta da família soma o que cada adulto guardou", async () => {
    const id = await goal(MAE, "Férias");
    await h.as(MAE, "select share_goal($1, true, 'family')", [id]);
    const wallet = await account(TIO, "checking");
    const savings = await account(TIO, "savings");
    await h.as(TIO, "select contribute_goal($1,$2,$3,$4,3000,$5)", [randomUUID(), id, wallet, savings, await today()]);
    const [seen] = await rows<{ saved_cents: string; my_saved_cents: string; planned_cents: string }>(
      PAI, "select saved_cents, my_saved_cents, planned_cents from shared_goals() where id = $1", [id]);
    expect([Number(seen!.saved_cents), Number(seen!.my_saved_cents), Number(seen!.planned_cents)]).toEqual([3000, 0, 5000]);
    expect(await rows(FORA, "select 1 from shared_goals()")).toEqual([]);
    await expect(h.as(MAE, "select share_goal($1, false)", [id])).rejects.toThrow("goal_has_others");
    const alone = await goal(SOLO, "Sem família");
    await expect(h.as(SOLO, "select share_goal($1, true, 'family')", [alone])).rejects.toThrow("no_partner");
  });

  it("o último adulto leva de volta as próprias contas e metas", async () => {
    const space = await value<string>(SOLO, "select create_family_space()");
    const b = await bill(SOLO, "Aluguel");
    const g = await goal(SOLO, "Reserva", 7000);
    await h.as(SOLO, "select share_bill($1, true, 'family')", [b]);
    await h.as(SOLO, "select share_goal($1, true, 'family')", [g]);
    await h.as(SOLO, "select leave_family($1)", [space]);
    expect(await admin("select 1 from spaces where id = $1", [space])).toEqual([]);
    expect(await admin("select space_id, visibility, data ? 'payer' as payer from items where id = $1", [b]))
      .toEqual([{ space_id: await personalOf(SOLO), visibility: "private", payer: false }]);
    const [kept] = await admin<{ space_id: string | null; monthly_cents: string }>("select space_id, monthly_cents from goals where id = $1", [g]);
    expect([kept!.space_id, Number(kept!.monthly_cents)]).toEqual([null, 7000]);
    expect(await admin("select 1 from goal_plans where goal_id = $1", [g])).toEqual([]);
  });
});

describe("papéis e posse", () => {
  it("só o Dono troca o papel de outro adulto", async () => {
    const tio = await memberId(TIO);
    await expect(h.as(PAI, "select set_family_role($1,'guardian')", [tio])).rejects.toThrow("owner_only");
    await expect(h.as(MAE, "select set_family_role($1,'owner')", [tio])).rejects.toThrow("invalid_role");
    await expect(h.as(MAE, "select set_family_role($1,'guardian')", [await memberId(MAE)])).rejects.toThrow("member_not_found");
    await expect(h.as(MAE, "select set_family_role($1,'guardian')", [lia])).rejects.toThrow("member_not_found");
    await h.as(MAE, "select set_family_role($1,'guardian')", [tio]);
    expect(await roleOf(TIO)).toBe("guardian");
    const code = await invite(TIO);
    await h.as(TIO, "select create_kids_pairing($1)", [lia]);
    await h.as(MAE, "select set_family_role($1,'member')", [tio]);
    expect(await roleOf(TIO)).toBe("member");
    await expect(h.as(FORA, "select accept_invite($1)", [code])).rejects.toThrow("invite_unavailable");
    expect(await admin("select 1 from kids_pairing_codes where created_by = $1", [TIO])).toEqual([]);
  });

  it("a posse pode ser passada, e quem passou vira Responsável", async () => {
    const open = await invite(MAE, "guardian");
    await h.as(MAE, "select transfer_family_ownership($1)", [await memberId(PAI)]);
    expect([await roleOf(PAI), await roleOf(MAE)]).toEqual(["owner", "guardian"]);
    expect(await one("select owner_id from spaces where id = $1", [family])).toBe(PAI);
    await expect(h.as(FORA, "select accept_invite($1)", [open])).rejects.toThrow("invite_unavailable");
    await expect(h.as(MAE, "select transfer_family_ownership($1)", [await memberId(TIO)])).rejects.toThrow("owner_only");
    await h.as(PAI, "select transfer_family_ownership($1)", [await memberId(MAE)]);
    expect([await roleOf(MAE), await roleOf(PAI)]).toEqual(["owner", "guardian"]);
  });
});

describe("teto, edição e avisos de missões", () => {
  it("só Responsável muda o teto, e a aprovação passa a respeitar o novo", async () => {
    await expect(h.as(TIO, "select set_daily_point_cap($1, 50)", [family])).rejects.toThrow("guardian_only");
    await expect(h.as(MAE, "select set_daily_point_cap($1, 0)", [family])).rejects.toThrow("invalid_cap");
    await h.as(PAI, "select set_daily_point_cap($1, 8)", [family]);
    const id = await mission(20);
    await h.as(MAE, "select submit_mission($1, true)", [id]);
    expect(await value(MAE, "select approve_mission($1,$2)", [id, await today()])).toBe(8);
    await h.as(PAI, "select set_daily_point_cap($1, 30)", [family]);
  });

  it("editar a missão leva junto o que está esperando resposta", async () => {
    const id = await mission(5, "daily");
    await h.as(MAE, "select submit_mission($1, true)", [id]);
    await expect(h.as(TIO, "select update_mission($1,'x',1,'daily')", [id])).rejects.toThrow("guardian_only");
    await expect(h.as(MAE, "select update_mission($1,'  ',1,'daily')", [id])).rejects.toThrow("invalid_name");
    await h.as(MAE, "select update_mission($1,'Nova',7,'once')", [id]);
    expect(await admin("select title, data->>'points' as points, data->>'recurrence' as r from items where id = $1", [id]))
      .toEqual([{ title: "Nova", points: "7", r: "once" }]);
    expect(await checks(id)).toEqual([{ period: "2000-01-01", status: "pending" }]);
  });

  it("conta o que aguarda aprovação só para quem é Responsável", async () => {
    const before = await value<number>(MAE, "select kids_awaiting()");
    await h.as(MAE, "select submit_mission($1, true)", [await mission()]);
    expect(await value(MAE, "select kids_awaiting()")).toBe(before + 1);
    expect(await value(TIO, "select kids_awaiting()")).toBe(0);
    expect(await value(FORA, "select kids_awaiting()")).toBe(0);
  });

  it("marcação de outro dia vale até 7 dias atrás e nunca antes de a missão existir", async () => {
    const id = await mission(5, "daily");
    await admin("update items set created_at = now() - interval '30 days' where id = $1", [id]);
    await h.as(MAE, "select submit_mission($1, true, $2)", [id, await daysAgo(3)]);
    expect(await checks(id)).toEqual([{ period: await daysAgo(3), status: "pending" }]);
    await expect(h.as(MAE, "select submit_mission($1, true, $2)", [id, await daysAgo(8)])).rejects.toThrow("mission_expired");
    await expect(h.as(MAE, "select submit_mission($1, true, $2)", [id, await daysAgo(-1)])).rejects.toThrow("mission_expired");
    await expect(h.as(MAE, "select submit_mission($1, true, $2)", [await mission(), await daysAgo(2)])).rejects.toThrow("mission_expired");
  });

  it("uma marcação antiga não desfaz o pedido para refazer", async () => {
    const id = await mission(5, "daily");
    await h.as(MAE, "select submit_mission($1, true)", [id]);
    await h.as(MAE, "select return_mission($1,$2,'de novo')", [id, await today()]);
    await h.as(MAE, "select submit_mission($1, true, null, now() - interval '1 hour')", [id]);
    expect((await checks(id))[0]!.status).toBe("returned");
    await h.as(MAE, "select submit_mission($1, true)", [id]);
    expect((await checks(id))[0]!.status).toBe("pending");
  });
});

describe("aparelho da criança", () => {
  const pairing = (child = lia, user = MAE) => value<string>(user, "select create_kids_pairing($1)", [child]);
  const pair = (code: string) => value<string>(null, "select pair_kids_device($1)", [code]);
  const state = (token: string) =>
    value<{ childId: string; childName: string; missions: { id: string }[]; checks: unknown[]; balance: number }>(
      null, "select kids_device_state($1)", [token]);

  it("o código é de uso único, vence e o segredo não fica guardado", async () => {
    await expect(pairing(lia, TIO)).rejects.toThrow("child_not_found");
    await expect(pairing(lia, FORA)).rejects.toThrow("child_not_found");
    const old = await pairing();
    const code = await pairing();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    await expect(pair(old)).rejects.toThrow("pairing_invalid");
    // Aceita minúsculas e o traço que a tela mostra.
    const token = await pair(`${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase());
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    await expect(pair(code)).rejects.toThrow("pairing_invalid");
    const stored = JSON.stringify(await admin("select * from kids_devices"));
    expect(stored).not.toContain(token);

    const late = await pairing();
    await admin("update kids_pairing_codes set expires_at = now() - interval '1 second'");
    await expect(pair(late)).rejects.toThrow("pairing_invalid");
  });

  it("o aparelho vê e marca só o que é daquela criança", async () => {
    const mine = await mission(5, "daily", lia);
    const sisters = await mission(5, "daily", bia);
    const token = await pair(await pairing(lia));
    const seen = await state(token);
    expect([seen.childId, seen.childName]).toEqual([lia, "Lia"]);
    expect(seen.missions.map((m) => m.id)).toContain(mine);
    expect(seen.missions.map((m) => m.id)).not.toContain(sisters);
    expect(JSON.stringify(seen)).not.toContain("Luz da casa");
    await h.as(null, "select kids_device_submit($1,$2,true)", [token, mine]);
    expect((await checks(mine))[0]!.status).toBe("pending");
    await expect(h.as(null, "select kids_device_submit($1,$2,true)", [token, sisters])).rejects.toThrow("mission_not_found");
    await expect(state("0".repeat(64))).rejects.toThrow("device_revoked");
  });

  it("sem conta não alcança tabelas nem as funções dos adultos", async () => {
    for (const sql of ["select * from kids_devices", "select * from items", "select * from space_members",
      "select * from kids_pairing_codes", "select kids_awaiting()", "select require_kids_device('x')"]) {
      await expect(rows(null, sql)).rejects.toThrow(/permission denied/);
    }
    await expect(rows(MAE, "select * from kids_devices")).rejects.toThrow(/permission denied/);
    await expect(h.as(null, "select submit_mission($1, true)", [randomUUID()])).rejects.toThrow(/permission denied/);
  });

  it("o responsável vê os aparelhos e desliga; o próprio aparelho também pode se desligar", async () => {
    const token = await pair(await pairing(bia));
    const list = await rows<{ id: string; member_id: string }>(PAI, "select * from kids_device_list($1)", [family]);
    const mineList = list.filter((d) => d.member_id === bia);
    expect(mineList).toHaveLength(1);
    expect(await rows(TIO, "select * from kids_device_list($1)", [family])).toEqual([]);
    await expect(h.as(TIO, "select revoke_kids_device($1)", [mineList[0]!.id])).rejects.toThrow("device_not_found");
    await h.as(PAI, "select revoke_kids_device($1)", [mineList[0]!.id]);
    await expect(state(token)).rejects.toThrow("device_revoked");

    const other = await pair(await pairing(bia));
    await h.as(null, "select kids_device_disconnect($1)", [other]);
    await expect(state(other)).rejects.toThrow("device_revoked");
  });

  it("no máximo 5 aparelhos por criança, e remover o perfil desliga todos", async () => {
    const tokens: string[] = [];
    for (let i = 0; i < 5; i++) tokens.push(await pair(await pairing(bia)));
    await expect(pair(await pairing(bia))).rejects.toThrow("too_many_devices");
    await h.as(MAE, "select remove_child($1)", [bia]);
    await expect(state(tokens[0]!)).rejects.toThrow("device_revoked");
    expect(await admin("select 1 from kids_devices where member_id = $1", [bia])).toEqual([]);
  });
});
