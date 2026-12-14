import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const account = { checking: randomUUID(), savings: randomUUID(), card: randomUUID(), bia: randomUUID() };

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const balance = async (id: string) =>
  Number(await value(ANA, "select balance_cents from account_balances where id = $1", [id]));

const installments = (cents: number, count: number, day: string, op = randomUUID(), card = account.card) =>
  value<string>(ANA, "select add_installments($1,$2,$3,$4,$5,'Compras','Notebook')", [op, card, cents, count, day]);
const parts = (group: string) =>
  rows<{ id: string; cents: number; day: string; no: number; deleted: boolean }>(ANA,
    `select id, -amount_cents::int as cents, occurred_on::text as day, installment_no as no, deleted_at is not null as deleted
       from transactions where installment_group = $1 order by installment_no`, [group]);
const expense = (cents: number, extra: { debtor?: string; other?: number } = {}) =>
  value<string>(ANA, "select add_entry($1,$2,'expense',$3,'2026-01-10','Mercado','Feira',$4,$5)",
    [randomUUID(), account.checking, cents, extra.debtor ?? null, extra.other ?? 0]);
const edit = (id: string, change: { account?: string; cents?: number; day?: string; category?: string; description?: string }, user = ANA) =>
  h.as(user, "select edit_transaction($1,$2,$3,$4,$5,$6)",
    [id, change.account ?? null, change.cents ?? null, change.day ?? null, change.category ?? "Lazer", change.description ?? null]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
  await h.as(ANA, "insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$4,'Banco','checking',1000000), ($2,$4,'Reserva','savings',0), ($3,$4,'Cartão','credit_card',0)",
    [account.checking, account.savings, account.card, ANA]);
  await h.as(BIA, "insert into accounts (id, owner_id, name, kind) values ($1,$2,'Da Bia','credit_card')", [account.bia, BIA]);
});

describe("cartão", () => {
  it("guarda fechamento, vencimento e limite, só em cartão", async () => {
    await h.as(ANA, "update accounts set closing_day = 28, due_day = 5, limit_cents = 500000 where id = $1", [account.card]);
    await expect(h.as(ANA, "update accounts set closing_day = 32 where id = $1", [account.card])).rejects.toThrow(/check constraint/);
    await expect(h.as(ANA, "update accounts set limit_cents = 1 where id = $1", [account.checking])).rejects.toThrow(/card_fields_only_on_cards/);
  });

  it("deixa corrigir o saldo inicial (RN-183), mas não o tipo nem o dono", async () => {
    const opening = async () =>
      Number(await value(ANA, "select opening_balance_cents from accounts where id = $1", [account.card]));
    const before = await opening();
    // O saldo de hoje acompanha o valor inicial na mesma quantia.
    const balanceBefore = await balance(account.card);
    await h.as(ANA, "update accounts set opening_balance_cents = $2 where id = $1", [account.card, before + 500]);
    expect(await balance(account.card)).toBe(balanceBefore + 500);
    // Volta ao que era, para os outros testes.
    await h.as(ANA, "update accounts set opening_balance_cents = $2 where id = $1", [account.card, before]);
    expect(await balance(account.card)).toBe(balanceBefore);
    for (const change of ["kind = 'wallet'", `owner_id = '${BIA}'`]) {
      await expect(h.as(ANA, `update accounts set ${change} where id = $1`, [account.card])).rejects.toThrow(/permission denied/);
    }
    // Só a dona corrige o valor inicial.
    expect((await h.as(BIA, "update accounts set opening_balance_cents = 1 where id = $1 returning id", [account.card])).rows).toEqual([]);
  });
});

describe("parcelas", () => {
  it("divide sem perder centavo, uma por mês, e reenviar não duplica", async () => {
    const op = randomUUID();
    const group = await installments(100_000, 3, "2026-01-15", op);
    expect(await installments(100_000, 3, "2026-01-15", op)).toBe(group);
    expect(await parts(group)).toMatchObject([
      { cents: 33_334, day: "2026-01-15", no: 1 },
      { cents: 33_333, day: "2026-02-15", no: 2 },
      { cents: 33_333, day: "2026-03-15", no: 3 },
    ]);
    expect(await balance(account.card)).toBe(-100_000);
    await h.as(ANA, "select delete_transaction($1)", [(await parts(group))[1]!.id]);
    expect((await parts(group)).every((p) => p.deleted)).toBe(true);
    expect(await balance(account.card)).toBe(0);
  });

  it.each([
    ["2026-01-28", ["2026-01-28", "2026-02-28", "2026-03-28"]],
    ["2026-01-31", ["2026-01-31", "2026-03-01", "2026-03-31"]],
    ["2025-12-29", ["2025-12-29", "2026-01-29", "2026-03-01"]],
  ])("compra em %s não põe duas parcelas na mesma fatura", async (day, expected) => {
    const group = await installments(300, 3, day);
    expect((await parts(group)).map((p) => p.day)).toEqual(expected);
    await h.as(ANA, "select delete_transaction($1)", [(await parts(group))[0]!.id]);
  });

  it.each([
    ["uma parcela só", 1000, 1, account.card, "invalid_installments"],
    ["25 parcelas", 100000, 25, account.card, "invalid_installments"],
    ["menos de um centavo por parcela", 2, 3, account.card, "invalid_installments"],
    ["fora do cartão", 1000, 2, account.checking, "card_required"],
    ["no cartão de outra pessoa", 1000, 2, account.bia, "account_not_found"],
  ])("recusa %s", async (_, cents, count, card, error) => {
    await expect(installments(cents, count, "2026-01-10", randomUUID(), card)).rejects.toThrow(error);
  });
});

describe("editar lançamento", () => {
  it("corrige valor, conta, data e categoria, e o saldo acompanha", async () => {
    const id = await expense(5000);
    const before = await balance(account.checking);
    await edit(id, { cents: 7000, day: "2026-01-09", category: "Lazer", description: "Cinema" });
    expect(await balance(account.checking)).toBe(before - 2000);
    await edit(id, { account: account.card });
    expect(await balance(account.checking)).toBe(before + 5000);
    await h.as(ANA, "select delete_transaction($1)", [id]);
  });

  it("não aceita valor zero, data futura, conta alheia nem de outra pessoa", async () => {
    const id = await expense(100);
    await expect(edit(id, { cents: 0 })).rejects.toThrow("invalid_amount");
    await expect(edit(id, { day: "2999-01-01" })).rejects.toThrow("invalid_date");
    await expect(edit(id, { account: account.bia })).rejects.toThrow("account_not_found");
    await expect(edit(id, {}, BIA)).rejects.toThrow("transaction_not_found");
  });

  it("gasto dividido não fica menor que a parte da outra pessoa", async () => {
    const id = await expense(1000, { debtor: "Gi", other: 600 });
    await expect(edit(id, { cents: 599 })).rejects.toThrow("invalid_split");
    await edit(id, { cents: 600 });
  });

  it("numa parcela, a data e o cartão não mudam; categoria e descrição valem para a compra toda", async () => {
    const group = await installments(200, 2, "2026-01-10");
    const first = (await parts(group))[0]!.id;
    await expect(edit(first, { day: "2026-01-05" })).rejects.toThrow("not_editable");
    await edit(first, { category: "Saúde", description: "Óculos" });
    expect(await rows(ANA, "select distinct category, description from transactions where installment_group = $1", [group]))
      .toEqual([{ category: "Saúde", description: "Óculos" }]);
  });
});

describe("categorias e orçamentos", () => {
  it("renomear leva lançamentos, contas e soma os orçamentos", async () => {
    const id = await expense(100);
    await h.as(ANA, "insert into budgets values ($1,'Mercado',1000), ($1,'Feira',500)", [ANA]);
    await h.as(ANA, "select rename_category('expense','Mercado','Feira')");
    expect(await value(ANA, "select category from transactions where id = $1", [id])).toBe("Feira");
    expect(await rows(ANA, "select category, monthly_cents::int as cents from budgets")).toEqual([{ category: "Feira", cents: 1500 }]);
    expect(await rows(ANA, "select name, hidden from categories order by name")).toEqual([
      { name: "Feira", hidden: false },
      { name: "Mercado", hidden: true },
    ]);
  });

  it("Outros não é renomeada, e nada disso é visto por outra pessoa", async () => {
    await expect(h.as(ANA, "select rename_category('expense','Outros','X')")).rejects.toThrow("protected_category");
    await expect(h.as(ANA, "select rename_category('expense','Feira','  ')")).rejects.toThrow("category_required");
    expect(await rows(BIA, "select * from categories")).toEqual([]);
    expect(await rows(BIA, "select * from budgets")).toEqual([]);
    await expect(h.as(BIA, "insert into budgets values ($1,'x',1)", [ANA])).rejects.toThrow(/row-level security/);
  });
});

describe("metas", () => {
  let goal: string;
  const contribute = (cents: number, op = randomUUID(), from = account.checking, to = account.savings, user = ANA) =>
    h.as(user, "select contribute_goal($1,$2,$3,$4,$5,(now() at time zone 'America/Sao_Paulo')::date)", [op, goal, from, to, cents]);
  const progress = async () =>
    (await rows<{ saved: number; month: number }>(ANA, "select saved_cents::int as saved, month_cents::int as month from goal_progress where id = $1", [goal]))[0];

  beforeAll(async () => {
    goal = await value<string>(ANA, "insert into goals (owner_id, name, target_cents, initial_cents, monthly_cents) values ($1,'Viagem',500000,1000,20000) returning id", [ANA]);
  });

  it("aportar move o dinheiro para a poupança uma vez só", async () => {
    const checking = await balance(account.checking);
    const savings = await balance(account.savings);
    const op = randomUUID();
    await contribute(20000, op);
    await contribute(20000, op);
    expect(await balance(account.checking)).toBe(checking - 20000);
    expect(await balance(account.savings)).toBe(savings + 20000);
    expect(await progress()).toEqual({ saved: 21000, month: 20000 });
  });

  it("desfazer a transferência desfaz o aporte", async () => {
    const id = await value<string>(ANA, "select t.id from transactions t join goal_contributions c using (transfer_id) where c.goal_id = $1 limit 1", [goal]);
    await h.as(ANA, "select delete_transaction($1)", [id]);
    expect(await progress()).toEqual({ saved: 1000, month: 0 });
  });

  it("exige poupança como destino e conta com saldo como origem", async () => {
    await expect(contribute(1, randomUUID(), account.checking, account.card)).rejects.toThrow("savings_required");
    await expect(contribute(1, randomUUID(), account.card, account.savings)).rejects.toThrow("invalid_account");
  });

  it("meta e aporte são privados e o aporte não é gravado direto", async () => {
    expect(await rows(BIA, "select * from goal_progress")).toEqual([]);
    await expect(contribute(1, randomUUID(), account.checking, account.savings, BIA)).rejects.toThrow("goal_not_found");
    await expect(h.as(ANA, "insert into goal_contributions (goal_id, owner_id, transfer_id, amount_cents) values ($1,$2,$3,1)", [goal, ANA, randomUUID()])).rejects.toThrow(/permission denied/);
  });
});

describe("fechamento e exclusão", () => {
  it("o fechamento é por mês e privado", async () => {
    await h.as(ANA, "insert into month_closings (owner_id, month, summary) values ($1,'2026-01-01','{}')", [ANA]);
    await expect(h.as(ANA, "insert into month_closings (owner_id, month, summary) values ($1,'2026-01-02','{}')", [ANA])).rejects.toThrow(/check constraint/);
    expect(await rows(BIA, "select * from month_closings")).toEqual([]);
  });

  it("excluir a conta leva categorias, orçamentos, metas, parcelas e fechamentos", async () => {
    await h.as(ANA, "select delete_my_account()");
    const left = await h.db.query<{ n: number }>(
      `select ((select count(*) from categories) + (select count(*) from budgets) + (select count(*) from goals)
             + (select count(*) from goal_contributions) + (select count(*) from month_closings)
             + (select count(*) from transactions))::int as n`);
    expect(left.rows[0]!.n).toBe(0);
  });
});
