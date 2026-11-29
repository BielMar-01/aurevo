import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const CAIO = "00000000-0000-0000-0000-00000000000c";
const DAY = "2026-01-10";

let h: Awaited<ReturnType<typeof createDatabase>>;
let couple: string;
const bank: Record<string, string> = {};
const savings: Record<string, string> = {};
const card = randomUUID();

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const today = async () => (await admin<{ d: string }>("select (now() at time zone 'America/Sao_Paulo')::date::text as d"))[0]!.d;
const balance = async (user: string, id: string) =>
  Number(await value(user, "select balance_cents from account_balances where id = $1", [id]));
const personalOf = (user: string) => value<string>(user, "select id from spaces where kind = 'personal'");
const expense = (user: string, cents: number, day = DAY, couple_ = true) =>
  value<string>(user, "select add_entry($1,$2,'expense',$3,$4,'Mercado','Compra',null,0,$5)", [randomUUID(), bank[user], cents, day, couple_]);
const pending = async (user: string, month = "2026-01") =>
  Number((await rows<{ p: string }>(user, "select pending_cents as p from couple_balances($1) where month = $2", [couple, `${month}-01`]))[0]?.p ?? 0);
const split = (user: string, mode: string, percent: number | null = null, apply = false) =>
  h.as(user, "select set_couple_split($1,$2,$3,$4)", [couple, mode, percent, apply]);
const share = (user: string, key: string, on = true) =>
  h.as(user, "insert into space_shares (space_id, user_id, key, enabled) values ($1,$2,$3,$4) on conflict (space_id, user_id, key) do update set enabled = excluded.enabled", [couple, user, key, on]);
const join = async (host: string, guest: string) => {
  const code = await value<string>(host, "select create_invite($1)", [couple]);
  await h.as(guest, "select accept_invite($1)", [code]);
};
const addItem = async (user: string, space: string, kind: string, shared: boolean, data: object = {}, due: string | null = null) => {
  const id = randomUUID();
  await h.as(user, "insert into items (id, space_id, owner_id, kind, visibility, title, data, due_at) values ($1,$2,$3,$4,$5,'Luz',$6,$7)",
    [id, space, user, kind, shared ? "shared" : "private", JSON.stringify(data), due]);
  return id;
};

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"], [CAIO, "Caio"]] as const) {
    await h.createUser(id, name);
    bank[id] = randomUUID();
    savings[id] = randomUUID();
    await h.as(id, "insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$3,'Banco','checking',1000000), ($2,$3,'Reserva','savings',0)",
      [bank[id], savings[id], id]);
  }
  await h.as(ANA, "insert into accounts (id, owner_id, name, kind) values ($1,$2,'Cartão','credit_card')", [card, ANA]);
  couple = await value<string>(ANA, "select create_couple_space()");
  await join(ANA, BIA);
});

describe("divisão", () => {
  it("começa meio a meio", async () => {
    await expense(ANA, 10_000, "2026-01-05");
    expect(await pending(ANA)).toBe(5_000);
  });

  it("a porcentagem vale para o que vem depois; o que já foi marcado não muda", async () => {
    await split(ANA, "percent", 70);
    await expense(ANA, 10_000, "2026-02-05");
    await expense(BIA, 1_000, "2026-02-06");
    // Em fevereiro, Bia deve 30% de 100 e Ana deve 70% de 10.
    expect(await pending(ANA, "2026-02")).toBe(3_000 - 700);
    expect(await pending(BIA, "2026-02")).toBe(-(3_000 - 700));
    expect(await pending(ANA, "2026-01")).toBe(5_000);
    const mine = await rows<{ mine: boolean; p: string }>(ANA, "select mine, my_part_cents as p from couple_expenses($1,'2026-02-01') order by mine desc", [couple]);
    expect(mine.map((r) => Number(r.p))).toEqual([7_000, 700]);
    expect(await rows(BIA, "select my_bp from couple_split_info($1)", [couple])).toEqual([{ my_bp: 3000 }]);
  });

  it("pode aplicar aos meses ainda sem acerto, e só a eles", async () => {
    await h.as(BIA, "select settle_couple($1,'2026-01-01',-5000)", [couple]);
    await split(ANA, "percent", 100, true);
    expect(await pending(ANA, "2026-01")).toBe(0);
    expect(await pending(ANA, "2026-02")).toBe(-1_000);
    await split(ANA, "equal", null, true);
    expect(await pending(ANA, "2026-02")).toBe(4_500);
  });

  it("pela renda, só com o consentimento dos dois, e sem renda vale meio a meio", async () => {
    await expect(split(ANA, "income")).rejects.toThrow("income_consent_missing");
    await share(ANA, "income_for_split");
    await expect(split(ANA, "income")).rejects.toThrow("income_consent_missing");
    await share(BIA, "income_for_split");
    await split(ANA, "income");
    expect(await value(ANA, "select my_bp from couple_split_info($1)", [couple])).toBe(5000);
    const lastMonth = (await admin<{ d: string }>("select (date_trunc('month', now() at time zone 'America/Sao_Paulo') - interval '5 days')::date::text as d"))[0]!.d;
    for (const [user, cents] of [[ANA, 600_000], [BIA, 200_000]] as const) {
      await h.as(user, "select add_entry($1,$2,'income',$3,$4,'Salário')", [randomUUID(), bank[user], cents, lastMonth]);
    }
    expect(await value(ANA, "select my_bp from couple_split_info($1)", [couple])).toBe(7500);
    await share(BIA, "income_for_split", false);
    expect(await value(ANA, "select my_bp from couple_split_info($1)", [couple])).toBe(5000);
    await split(ANA, "equal");
  });

  it.each([["metade", null], ["percent", null], ["percent", 101]])("recusa %s %s", async (mode, percent) => {
    await expect(split(ANA, mode, percent)).rejects.toThrow("invalid_split_mode");
  });

  it("quem é de fora não muda nem consulta", async () => {
    await expect(split(CAIO, "equal")).rejects.toThrow("not_a_member");
    await expect(rows(CAIO, "select * from couple_split_info($1)", [couple])).rejects.toThrow("not_a_member");
    await expect(rows(ANA, "select average_income($1)", [BIA])).rejects.toThrow(/permission denied/);
    await expect(rows(ANA, "select couple_share_bp($1,$2)", [couple, BIA])).rejects.toThrow(/permission denied/);
  });
});

describe("acerto registrado e desfeito", () => {
  let settlement: string;
  const record = (user: string, account: string, op = randomUUID()) =>
    h.as(user, "select record_settlement_payment($1,$2,$3)", [op, settlement, account]);
  const undo = (user: string) => h.as(user, "select undo_settlement($1)", [settlement]);
  const list = (user: string) =>
    rows<{ id: string; i_receive: boolean; my_payment: boolean; partner_payment: boolean }>(user, "select * from couple_settlement_list($1)", [couple]);

  beforeAll(async () => {
    settlement = (await list(ANA))[0]!.id;
  });

  it("cada lado registra o seu na própria conta, uma vez, sem virar gasto nem receita", async () => {
    const before = [await balance(ANA, bank[ANA]!), await balance(BIA, bank[BIA]!)];
    await record(ANA, bank[ANA]!);
    await record(ANA, bank[ANA]!);
    expect(await balance(ANA, bank[ANA]!)).toBe(before[0]! + 5_000);
    expect(await balance(BIA, bank[BIA]!)).toBe(before[1]);
    await record(BIA, bank[BIA]!);
    expect(await balance(BIA, bank[BIA]!)).toBe(before[1]! - 5_000);
    expect((await list(ANA))[0]).toMatchObject({ i_receive: true, my_payment: true, partner_payment: true });
    expect(await admin("select distinct kind::text from transactions where settlement_id = $1", [settlement])).toEqual([{ kind: "reimbursement" }]);
  });

  it("não desfaz enquanto a outra pessoa tiver o registro dela", async () => {
    await expect(undo(ANA)).rejects.toThrow("settlement_has_payment");
    const mine = await value<string>(BIA, "select id from transactions where settlement_id = $1", [settlement]);
    await h.as(BIA, "select delete_transaction($1)", [mine]);
    const before = await balance(ANA, bank[ANA]!);
    await undo(ANA);
    expect(await balance(ANA, bank[ANA]!)).toBe(before - 5_000);
    expect(await list(ANA)).toEqual([]);
    expect(await pending(ANA, "2026-01")).toBe(5_000);
    await expect(undo(ANA)).rejects.toThrow("settlement_not_found");
  });

  it("não registra no cartão e quem é de fora não mexe", async () => {
    await h.as(ANA, "select settle_couple($1,'2026-01-01',5000)", [couple]);
    settlement = (await list(ANA))[0]!.id;
    await expect(record(ANA, card)).rejects.toThrow("invalid_account");
    await expect(record(CAIO, bank[CAIO]!)).rejects.toThrow("settlement_not_found");
    await expect(undo(CAIO)).rejects.toThrow("settlement_not_found");
  });
});

describe("só o resumo", () => {
  it("publica o total só da categoria escolhida, sem detalhes e sem o que é do casal", async () => {
    const now = await today();
    const month = `${now.slice(0, 7)}-01`;
    await h.as(BIA, "select add_entry($1,$2,'expense',4000,$3,'Lazer','Segredo')", [randomUUID(), bank[BIA], now]);
    await h.as(BIA, "select add_entry($1,$2,'expense',900,$3,'Saúde','Outro')", [randomUUID(), bank[BIA], now]);
    const shared = await value<string>(BIA, "select add_entry($1,$2,'expense',5000,$3,'Lazer','Do casal',null,0,true)", [randomUUID(), bank[BIA], now]);
    const summary = () => rows(ANA, "select mine, category, cents::int as cents from couple_summaries($1,$2)", [couple, month]);
    expect(await summary()).toEqual([]);
    await share(BIA, "summary:Lazer");
    expect(await summary()).toEqual([{ mine: false, category: "Lazer", cents: 4000 }]);
    expect(await rows(ANA, "select 1 from transactions where owner_id = $1", [BIA])).toEqual([]);
    await share(BIA, "summary:Lazer", false);
    expect(await summary()).toEqual([]);
    await h.as(BIA, "select delete_transaction($1)", [shared]);
    await expect(rows(CAIO, "select * from couple_summaries($1,$2)", [couple, month])).rejects.toThrow("not_a_member");
  });

  it("ninguém publica em nome da outra pessoa", async () => {
    await expect(h.as(ANA, "insert into space_shares (space_id, user_id, key, enabled) values ($1,$2,'summary:Saúde',true)", [couple, BIA]))
      .rejects.toThrow(/row-level security/);
  });
});

describe("contas da casa", () => {
  const share_ = (user: string, id: string, on = true) => value<boolean>(user, "select share_bill($1,$2)", [id, on]);
  const makeBill = async () => addItem(ANA, await personalOf(ANA), "bill", false,
    { amount_cents: 20_000, category: "Moradia", repeat: "monthly", repeat_day: 5 }, "2026-01-05T12:00:00-03:00");
  const open = (user: string) =>
    rows<{ id: string; payer: string }>(user, "select id, data->>'payer' as payer from items where kind = 'bill' and done_at is null and deleted_at is null and visibility = 'shared'");

  it("só quem criou compartilha; quem paga começa sendo quem criou", async () => {
    const id = await makeBill();
    expect(await share_(BIA, id)).toBe(false);
    expect(await share_(ANA, id)).toBe(true);
    expect(await open(BIA)).toEqual([{ id, payer: ANA }]);
    await h.as(BIA, "update items set data = jsonb_set(data, '{payer}', to_jsonb($2::text)) where id = $1", [id, BIA]);
    await expect(h.as(BIA, "update items set data = jsonb_set(data, '{payer}', to_jsonb($2::text)) where id = $1", [id, CAIO]))
      .rejects.toThrow("invalid_payer");
    expect(await share_(ANA, id, false)).toBe(true);
    expect(await open(BIA)).toEqual([]);
    expect(await admin("select data ? 'payer' as has from items where id = $1", [id])).toEqual([{ has: false }]);
  });

  it("a outra pessoa paga: entra no acerto, cria a seguinte e desfazer reabre", async () => {
    const id = await makeBill();
    await share_(ANA, id);
    const before = await pending(ANA, "2026-01");
    const entry = await value<string>(BIA, "select pay_bill($1,$2,$3)", [id, bank[BIA], DAY]);
    expect(await pending(ANA, "2026-01")).toBe(before - 10_000);
    expect(await admin("select owner_id from items where previous_bill_id = $1", [id])).toEqual([{ owner_id: ANA }]);
    expect(await rows(ANA, "select 1 from transactions where id = $1", [entry])).toEqual([]);
    await h.as(BIA, "select delete_transaction($1)", [entry]);
    expect(await admin("select 1 from items where previous_bill_id = $1", [id])).toEqual([]);
    expect((await open(ANA)).map((b) => b.id)).toContain(id);
  });

  it("quem é de fora não paga nem compartilha; receita não é compartilhada", async () => {
    const id = (await open(ANA))[0]!.id;
    await expect(h.as(CAIO, "select pay_bill($1,$2,$3)", [id, bank[CAIO], DAY])).rejects.toThrow("bill_not_found");
    const income = await addItem(ANA, await personalOf(ANA), "bill", false, { amount_cents: 100, income: true }, "2026-01-05T12:00:00-03:00");
    expect(await share_(ANA, income)).toBe(false);
  });
});

describe("metas compartilhadas", () => {
  let goal: string;
  const view = async (user: string) =>
    (await rows<Record<string, string | boolean>>(user, "select * from shared_goals()"))[0]!;
  const contribute = (user: string, cents: number) =>
    h.as(user, "select contribute_goal($1,$2,$3,$4,$5,$6)", [randomUUID(), goal, bank[user], savings[user], cents, DAY]);
  const withdraw = (user: string, cents: number) =>
    h.as(user, "select withdraw_goal($1,$2,$3,$4,$5,$6)", [randomUUID(), goal, savings[user], bank[user], cents, DAY]);

  beforeAll(async () => {
    goal = randomUUID();
    await h.as(ANA, "insert into goals (id, owner_id, name, target_cents, initial_cents, monthly_cents) values ($1,$2,'Viagem',100000,10000,5000)", [goal, ANA]);
  });

  it("privada, só a dona vê; compartilhada, os dois veem o total e cada um tem o seu plano", async () => {
    expect(await rows(BIA, "select * from goals")).toEqual([]);
    await expect(h.as(BIA, "select share_goal($1,true)", [goal])).rejects.toThrow("goal_not_found");
    await h.as(ANA, "select share_goal($1,true)", [goal]);
    await h.as(BIA, "insert into goal_plans (goal_id, user_id, monthly_cents) values ($1,$2,3000)", [goal, BIA]);
    await contribute(ANA, 20_000);
    await contribute(BIA, 7_000);
    expect(await view(BIA)).toMatchObject({ saved_cents: 37_000, my_saved_cents: 7_000, my_monthly_cents: 3_000, planned_cents: 8_000, mine: false });
    expect(await view(ANA)).toMatchObject({ saved_cents: 37_000, my_saved_cents: 30_000, my_monthly_cents: 5_000, mine: true });
    expect(await rows(CAIO, "select * from shared_goals()")).toEqual([]);
    expect(await rows(CAIO, "select * from goals")).toEqual([]);
  });

  it("ninguém retira o que a outra pessoa guardou nem mexe no plano dela", async () => {
    await expect(withdraw(BIA, 7_001)).rejects.toThrow("withdraw_too_large");
    await withdraw(BIA, 1_000);
    expect(await view(ANA)).toMatchObject({ saved_cents: 36_000 });
    const touched = await h.as(BIA, "update goal_plans set monthly_cents = 0 where user_id = $1", [ANA]);
    expect(touched.affectedRows).toBe(0);
    await expect(h.as(BIA, "update goals set owner_id = $2 where id = $1", [goal, BIA])).rejects.toThrow(/permission denied/);
    await expect(h.as(BIA, "update goals set space_id = null where id = $1", [goal])).rejects.toThrow(/permission denied/);
    expect((await h.as(CAIO, "delete from goals where id = $1", [goal])).affectedRows).toBe(0);
    // Bia não é dona do espaço nem criou a meta.
    expect((await h.as(BIA, "delete from goals where id = $1", [goal])).affectedRows).toBe(0);
  });

  it("não volta a ser só minha depois que a outra pessoa guardou", async () => {
    await expect(h.as(ANA, "select share_goal($1,false)", [goal])).rejects.toThrow("goal_has_others");
  });
});

describe("hábito compartilhado", () => {
  it("cada pessoa marca o seu, e só quem criou muda quem vê", async () => {
    const id = await addItem(ANA, await personalOf(ANA), "habit", false);
    expect(await value(ANA, "select move_item_to($1,'couple')", [id])).toBe(true);
    for (const user of [ANA, BIA]) {
      await h.as(user, "insert into habit_checks (item_id, day, user_id) values ($1,$2,$3)", [id, DAY, user]);
    }
    expect(await rows(ANA, "select 1 from habit_checks where item_id = $1", [id])).toHaveLength(2);
    expect(await value(BIA, "select move_item_to($1,'personal')", [id])).toBe(false);
  });
});

describe("remover, sair e excluir a conta", () => {
  it("só o Dono remove; contas e metas ficam com quem fica", async () => {
    await expect(h.as(BIA, "select remove_couple_member($1)", [couple])).rejects.toThrow("cannot_remove");
    const bill = await addItem(BIA, couple, "bill", true, { amount_cents: 500, payer: BIA }, "2026-01-05T12:00:00-03:00");
    await h.as(ANA, "select remove_couple_member($1)", [couple]);
    expect(await admin("select data->>'payer' as payer from items where id = $1", [bill])).toEqual([{ payer: ANA }]);
    expect(await rows(BIA, "select * from shared_goals()")).toEqual([]);
    // O que Bia guardou foi com ela: o total da meta deixa de contar.
    expect(await value(ANA, "select saved_cents from shared_goals()")).toBe(30000);
    await join(ANA, BIA);
  });

  it("quem criou sai: a meta passa para quem fica", async () => {
    await h.as(ANA, "select leave_couple($1)", [couple]);
    expect(await admin("select owner_id from goals where space_id = $1", [couple])).toEqual([{ owner_id: BIA }]);
    await join(BIA, ANA);
  });

  it("excluir a conta mantém o compartilhado e apaga o dinheiro, sem violar referências", async () => {
    const bill = await addItem(ANA, couple, "bill", true, { amount_cents: 500, payer: ANA }, "2026-01-05T12:00:00-03:00");
    const paid = await addItem(ANA, couple, "bill", true, { amount_cents: 700, payer: ANA }, "2026-01-05T12:00:00-03:00");
    const entry = await value<string>(BIA, "select pay_bill($1,$2,$3)", [paid, bank[BIA], DAY]);
    const habit = await addItem(ANA, couple, "habit", true);
    await h.as(ANA, "select delete_my_account()");
    expect(await admin("select owner_id, data->>'payer' as payer from items where id = $1", [bill])).toEqual([{ owner_id: null, payer: BIA }]);
    expect(await admin("select owner_id from items where id = $1", [habit])).toEqual([{ owner_id: null }]);
    expect(await admin("select 1 from transactions where id = $1", [entry])).toHaveLength(1);
    expect(await admin("select 1 from goals where owner_id = $1", [ANA])).toEqual([]);
  });

  it("a última pessoa a sair apaga o espaço sem quebrar o histórico dela", async () => {
    await h.as(BIA, "select leave_couple($1)", [couple]);
    expect(await admin("select 1 from spaces where id = $1", [couple])).toEqual([]);
    expect(await admin("select 1 from goals where space_id is not null")).toEqual([]);
    expect((await admin("select 1 from transactions where owner_id = $1", [BIA])).length).toBeGreaterThan(0);
  });
});
