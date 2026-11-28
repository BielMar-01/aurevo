import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const CHECKING = "a0000000-0000-0000-0000-000000000001";
const CARD = "a0000000-0000-0000-0000-000000000002";
const BIA_ACCOUNT = "a0000000-0000-0000-0000-000000000003";
const BILL = "b0000000-0000-0000-0000-000000000001";
const DAY = "2026-01-10";

let h: Awaited<ReturnType<typeof createDatabase>>;
let personal: string;

const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await h.as<Record<string, T>>(user, sql, params)).rows[0] ?? {})[0] as T;
const balance = async (account: string) =>
  Number(await value(ANA, "select balance_cents from account_balances where id = $1", [account]));
const openReceivables = async () =>
  Number(await value(ANA, "select coalesce(sum(amount_cents),0) from receivables where settled_at is null"));
const activeTransactions = async () =>
  Number(await value(ANA, "select count(*) from transactions where deleted_at is null"));

const entry = (user: string, account: string, kind: string, cents: number, extra: { op?: string; day?: string; debtor?: string; other?: number } = {}) =>
  value<string>(user, "select add_entry($1,$2,$3,$4,$5,'Mercado','Compra',$6,$7)", [
    extra.op ?? randomUUID(), account, kind, cents, extra.day ?? DAY, extra.debtor ?? null, extra.other ?? 0,
  ]);
const undo = (id: string) => h.as(ANA, "select delete_transaction($1)", [id]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
  await h.as(ANA, "insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$3,'Banco','checking',500000), ($2,$3,'Cartão','credit_card',-10000)", [CHECKING, CARD, ANA]);
  await h.as(BIA, "insert into accounts (id, owner_id, name, kind) values ($1,$2,'Da Bia','checking')", [BIA_ACCOUNT, BIA]);
  personal = await value<string>(ANA, "select id from spaces where kind = 'personal'");
});

describe("privacidade do dinheiro", () => {
  it("cada pessoa vê só as próprias contas e saldos", async () => {
    expect(Number(await value(BIA, "select count(*) from accounts"))).toBe(1);
    expect(Number(await value(BIA, "select count(*) from account_balances"))).toBe(1);
  });

  it("ninguém lança na conta de outra pessoa", async () => {
    await expect(entry(BIA, CHECKING, "expense", 100)).rejects.toThrow("account_not_found");
  });

  it("lançamento não é gravado nem alterado direto na tabela", async () => {
    await expect(h.as(ANA, "insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on) values ($1,$2,$3,'income',1,$4)", [personal, ANA, CHECKING, DAY])).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "update transactions set amount_cents = 1")).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "update receivables set settled_at = now()")).rejects.toThrow(/permission denied/);
  });

  it("funções internas não podem ser chamadas", async () => {
    await expect(h.as(ANA, "select personal_space_of($1)", [BIA])).rejects.toThrow(/permission denied/);
  });
});

describe("lançamentos", () => {
  it("despesa baixa o saldo, e reenviar não duplica", async () => {
    const op = randomUUID();
    const first = await entry(ANA, CHECKING, "expense", 12000, { op });
    expect(await entry(ANA, CHECKING, "expense", 12000, { op })).toBe(first);
    expect(await balance(CHECKING)).toBe(488000);
    await undo(first);
    await undo(first);
    expect(await balance(CHECKING)).toBe(500000);
  });

  it.each([
    ["valor zero", "expense", 0, {}, "invalid_amount"],
    ["data futura", "expense", 100, { day: "2999-01-01" }, "invalid_date"],
    ["tipo que não é receita nem despesa", "transfer", 100, {}, "invalid_kind"],
    ["divisão maior que o gasto", "expense", 100, { debtor: "Gi", other: 101 }, "invalid_split"],
    ["divisão sem nome", "expense", 100, { other: 50 }, "invalid_split"],
    ["receita dividida", "income", 100, { debtor: "Gi", other: 50 }, "invalid_split"],
  ])("recusa %s", async (_, kind, cents, extra, error) => {
    await expect(entry(ANA, CHECKING, kind, cents, extra)).rejects.toThrow(error);
  });

  it("gasto no cartão aumenta a fatura sem mexer no saldo; pagar a fatura é transferência", async () => {
    const purchase = await entry(ANA, CARD, "expense", 5000);
    expect(await balance(CARD)).toBe(-15000);
    expect(await balance(CHECKING)).toBe(500000);

    const op = randomUUID();
    const pay = () => value<string>(ANA, "select add_transfer($1,$2,$3,$4,$5)", [op, CHECKING, CARD, 15000, DAY]);
    const pair = await pay();
    expect(await pay()).toBe(pair);
    expect(await balance(CARD)).toBe(0);
    expect(await balance(CHECKING)).toBe(485000);

    // Desfazer uma ponta desfaz as duas.
    const oneSide = await value<string>(ANA, "select id from transactions where transfer_id = $1 and amount_cents > 0", [pair]);
    await undo(oneSide);
    expect(await balance(CARD)).toBe(-15000);
    expect(await balance(CHECKING)).toBe(500000);
    await undo(purchase);
  });

  it("não transfere para a mesma conta nem para a de outra pessoa", async () => {
    const transfer = (to: string) => h.as(ANA, "select add_transfer($1,$2,$3,100,$4)", [randomUUID(), CHECKING, to, DAY]);
    await expect(transfer(CHECKING)).rejects.toThrow("same_account");
    await expect(transfer(BIA_ACCOUNT)).rejects.toThrow("account_not_found");
  });
});

describe("quem me deve", () => {
  it("dividir cria o valor a receber; receber devolve ao saldo uma única vez", async () => {
    const expense = await entry(ANA, CHECKING, "expense", 12000, { debtor: "Giovanna", other: 6000 });
    expect(await balance(CHECKING)).toBe(488000);
    expect(await openReceivables()).toBe(6000);

    const id = await value<string>(ANA, "select id from receivables where source_transaction_id = $1", [expense]);
    const receive = () => value<string | null>(ANA, "select settle_receivable($1,$2,$3)", [id, CHECKING, DAY]);
    const payment = await receive();
    expect(await receive()).toBeNull();
    expect(await balance(CHECKING)).toBe(494000);
    expect(await openReceivables()).toBe(0);

    await expect(undo(expense)).rejects.toThrow("receivable_already_settled");
    await undo(payment!);
    expect(await openReceivables()).toBe(6000);
    await undo(expense);
    expect(await openReceivables()).toBe(0);
    expect(await balance(CHECKING)).toBe(500000);
    expect(await activeTransactions()).toBe(0);
  });

  it("não recebe num cartão nem baixa o que é de outra pessoa", async () => {
    await h.as(ANA, "insert into receivables (owner_id, debtor_name, amount_cents) values ($1,'Pedro',3500)", [ANA]);
    const id = await value<string>(ANA, "select id from receivables where debtor_name = 'Pedro'");
    await expect(h.as(ANA, "select settle_receivable($1,$2,$3)", [id, CARD, DAY])).rejects.toThrow("invalid_account");
    await expect(h.as(BIA, "select settle_receivable($1,$2,$3)", [id, BIA_ACCOUNT, DAY])).rejects.toThrow("receivable_not_found");
  });
});

describe("contas a pagar", () => {
  beforeAll(async () => {
    await h.as(ANA, "insert into items (id, space_id, owner_id, kind, title, due_at, data) values ($1,$2,$3,'bill','Luz',now(),$4)", [BILL, personal, ANA, '{"amount_cents":21240}']);
  });

  it.each(['{}', '{"amount_cents":0}', '{"amount_cents":10.5}', '{"amount_cents":"100"}'])("recusa conta com dados %s", async (data) => {
    await expect(h.as(ANA, "insert into items (space_id, owner_id, kind, title, due_at, data) values ($1,$2,'bill','x',now(),$3)", [personal, ANA, data])).rejects.toThrow(/bill_has_amount_and_due/);
  });

  it("pagar registra a saída uma vez só, e desfazer reabre a conta", async () => {
    const pay = () => value<string | null>(ANA, "select pay_bill($1,$2,$3)", [BILL, CHECKING, DAY]);
    const payment = await pay();
    expect(await pay()).toBeNull();
    expect(await balance(CHECKING)).toBe(478760);
    expect(await value(ANA, "select done_at is not null from items where id = $1", [BILL])).toBe(true);

    await undo(payment!);
    expect(await value(ANA, "select done_at is null from items where id = $1", [BILL])).toBe(true);
    expect(await pay()).not.toBeNull();
  });

  it("outra pessoa não paga a minha conta", async () => {
    await expect(h.as(BIA, "select pay_bill($1,$2,$3)", [BILL, BIA_ACCOUNT, DAY])).rejects.toThrow("bill_not_found");
  });
});

describe("contas e ajustes", () => {
  it("não exclui conta com lançamentos, mesmo desfeitos", async () => {
    await expect(h.as(ANA, "delete from accounts where id = $1", [CHECKING])).rejects.toThrow(/foreign key/);
  });

  it("ajustes do cálculo são privados e não aceitam negativo", async () => {
    await h.as(ANA, "insert into money_settings (user_id, safety_margin_cents) values ($1, 30000)", [ANA]);
    expect(Number(await value(BIA, "select count(*) from money_settings"))).toBe(0);
    await expect(h.as(ANA, "update money_settings set planned_expenses_cents = -1")).rejects.toThrow(/check constraint/);
  });
});
