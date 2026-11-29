import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { invoiceForecast, nextClosing } from "../../core/src/cards";
import { nextBillDay, type BillRule } from "../../core/src/recurrence";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const DAY = "2026-01-10";

let h: Awaited<ReturnType<typeof createDatabase>>;
let personal: string;
const acc = { bank: randomUUID(), savings: randomUUID(), card: randomUUID(), extra: randomUUID(), bia: randomUUID() };

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const balance = async (id: string) =>
  Number(await value(ANA, "select balance_cents from account_balances where id = $1", [id]));

const today = async () => (await admin<{ d: string }>("select (now() at time zone 'America/Sao_Paulo')::date::text as d"))[0]!.d;
const expense = (cents: number, account = acc.bank) =>
  value<string>(ANA, "select add_entry($1,$2,'expense',$3,$4,'Compras','Compra')", [randomUUID(), account, cents, DAY]);
const installments = (cents: number, count: number, day: string, card = acc.card) =>
  value<string>(ANA, "select add_installments($1,$2,$3,$4,$5,'Compras','Notebook')", [randomUUID(), card, cents, count, day]);
const parts = (group: string) =>
  rows<{ id: string; cents: number; day: string; no: number }>(ANA,
    "select id, -amount_cents::int as cents, occurred_on::text as day, installment_no as no from transactions where installment_group = $1 and deleted_at is null order by installment_no", [group]);
const refund = (id: string, cents: number, op = randomUUID(), user = ANA) =>
  value<string>(user, "select add_refund($1,$2,$3,$4)", [op, id, cents, DAY]);
const undo = (id: string) => h.as(ANA, "select delete_transaction($1)", [id]);
const edit = (id: string, change: { account?: string; cents?: number; day?: string; category?: string; description?: string; to?: string }) =>
  h.as(ANA, "select edit_transaction($1,$2,$3,$4,$5,$6,$7)",
    [id, change.account ?? null, change.cents ?? null, change.day ?? null, change.category ?? "Lazer", change.description ?? null, change.to ?? null]);
const history = (id: string) =>
  rows<{ before: Record<string, unknown> }>(ANA, "select before from transaction_history where transaction_id = $1 order by id", [id]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
  personal = await value<string>(ANA, "select id from spaces where kind = 'personal'");
  await h.as(ANA, "insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$4,'Banco','checking',1000000), ($2,$4,'Reserva','savings',0), ($3,$4,'Cartão','credit_card',0)",
    [acc.bank, acc.savings, acc.card, ANA]);
  await h.as(ANA, "update accounts set closing_day = 28, due_day = 10 where id = $1", [acc.card]);
  await h.as(BIA, "insert into accounts (id, owner_id, name, kind) values ($1,$2,'Da Bia','credit_card')", [acc.bia, BIA]);
});

describe("cada parcela numa fatura, com qualquer fechamento", () => {
  const closings = [1, 15, 28, 29, 30, 31];
  const days = ["2025-01-28", "2025-01-29", "2025-01-30", "2025-01-31", "2025-02-28", "2025-03-30", "2024-12-31", "2025-06-15"];

  it.each(closings)("fechamento %i", async (closing) => {
    for (const day of days) {
      const dates = (await admin<{ d: string }>(
        "select installment_day($1, n, $2)::text as d from generate_series(1, 24) n", [day, closing])).map((r) => r.d);
      expect(dates[0]).toBe(day);
      const invoices = dates.map((d) => nextClosing(d, closing).slice(0, 7));
      const first = Number(invoices[0]!.slice(0, 4)) * 12 + Number(invoices[0]!.slice(5));
      invoices.forEach((month, i) => {
        expect(Number(month.slice(0, 4)) * 12 + Number(month.slice(5)), `${day} parcela ${i + 1}: ${dates[i]}`).toBe(first + i);
      });
    }
  });

  it("sem fechamento, é o mesmo dia de cada mês", async () => {
    const dates = await admin<{ d: string }>("select installment_day('2025-01-31', n, null)::text as d from generate_series(1,4) n");
    expect(dates.map((r) => r.d)).toEqual(["2025-01-31", "2025-02-28", "2025-03-31", "2025-04-30"]);
    expect(invoiceForecast({ today: "2025-01-31", closingDay: 31, dueDay: null, charges: [{ day: dates[1]!.d, cents: 1 }] }))
      .toHaveLength(1);
  });
});

describe("cartão adicional", () => {
  it("liga a um cartão principal próprio, sem fatura nem limite", async () => {
    const insert = (parent: string, extra = "") =>
      h.as(ANA, `insert into accounts (id, owner_id, name, kind, parent_id) values ($1,$2,'Adicional','credit_card',$3)${extra}`,
        [randomUUID(), ANA, parent]);
    await expect(insert(acc.bank)).rejects.toThrow("invalid_main_card");
    await expect(insert(acc.bia)).rejects.toThrow("invalid_main_card");
    await h.as(ANA, "insert into accounts (id, owner_id, name, kind, parent_id) values ($1,$2,'Do filho','credit_card',$3)", [acc.extra, ANA, acc.card]);
    await expect(insert(acc.extra)).rejects.toThrow("invalid_main_card");
    await expect(h.as(ANA, "update accounts set limit_cents = 100 where id = $1", [acc.extra])).rejects.toThrow(/additional_card_has_no_own_invoice/);
  });

  it("as parcelas usam o fechamento do cartão principal", async () => {
    const group = await installments(300, 3, "2025-12-29", acc.extra);
    expect((await parts(group)).map((p) => p.day)).toEqual(["2025-12-29", "2026-01-29", "2026-03-01"]);
    await undo((await parts(group))[0]!.id);
  });
});

describe("estorno", () => {
  it("volta para a mesma conta, não passa do valor e reenviar não duplica", async () => {
    const id = await expense(10_000);
    const before = await balance(acc.bank);
    const op = randomUUID();
    const first = await refund(id, 4_000, op);
    expect(await refund(id, 4_000, op)).toBe(first);
    expect(await balance(acc.bank)).toBe(before + 4_000);
    await expect(refund(id, 6_001)).rejects.toThrow("refund_too_large");
    expect(await rows(ANA, "select kind::text, category, refund_of from transactions where id = $1", [first]))
      .toEqual([{ kind: "reimbursement", category: "Compras", refund_of: id }]);
    // A compra não é desfeita nem reduzida abaixo do que já voltou.
    await expect(undo(id)).rejects.toThrow("has_refunds");
    await expect(edit(id, { cents: 3_999 })).rejects.toThrow("refund_too_large");
    await expect(edit(id, { account: acc.savings })).rejects.toThrow("has_refunds");
    await edit(id, { category: "Saúde" });
    expect(await value(ANA, "select category from transactions where id = $1", [first])).toBe("Saúde");
    await undo(first);
    await undo(id);
  });

  it("na compra parcelada, o limite é o total e vale a partir de qualquer parcela", async () => {
    const group = await installments(900, 3, DAY);
    const [one, two] = await parts(group);
    const id = await refund(two!.id, 900);
    expect(await value(ANA, "select refund_of from transactions where id = $1", [id])).toBe(one!.id);
    await expect(refund(one!.id, 1)).rejects.toThrow("refund_too_large");
    await expect(undo(two!.id)).rejects.toThrow("has_refunds");
    await undo(id);
    await undo(two!.id);
  });

  it("não vale em gasto dividido, de outra pessoa nem em receita", async () => {
    const split = await value<string>(ANA, "select add_entry($1,$2,'expense',1000,$3,'Lazer',null,'Rui',500)", [randomUUID(), acc.bank, DAY]);
    await expect(refund(split, 100)).rejects.toThrow("refund_of_shared");
    await expect(refund(await expense(100), 100, randomUUID(), BIA)).rejects.toThrow("transaction_not_found");
    const income = await value<string>(ANA, "select add_entry($1,$2,'income',1000,$3,'Salário')", [randomUUID(), acc.bank, DAY]);
    await expect(refund(income, 100)).rejects.toThrow("transaction_not_found");
  });
});

describe("fatura", () => {
  it("pagamento parcial com encargos entra junto, uma vez só", async () => {
    await expense(50_000, acc.card);
    const owed = await balance(acc.card);
    const bank = await balance(acc.bank);
    const op = randomUUID();
    const pay = () => h.as(ANA, "select pay_invoice($1,$2,$3,20000,$4,1500)", [op, acc.card, acc.bank, DAY]);
    await pay();
    await pay();
    expect(await balance(acc.card)).toBe(owed + 20_000 - 1_500);
    expect(await balance(acc.bank)).toBe(bank - 20_000);
    expect(await admin("select 1 from transactions where owner_id = $1 and category = 'Juros e tarifas'", [ANA])).toHaveLength(1);
    await expect(h.as(ANA, "select pay_invoice($1,$2,$3,100,$4,-1)", [randomUUID(), acc.card, acc.bank, DAY])).rejects.toThrow("invalid_amount");
    await expect(h.as(ANA, "select pay_invoice($1,$2,$3,100,$4)", [randomUUID(), acc.bank, acc.bank, DAY])).rejects.toThrow("card_required");
    await expect(h.as(ANA, "select pay_invoice($1,$2,$3,100,$4)", [randomUUID(), acc.card, acc.card, DAY])).rejects.toThrow("invalid_account");
    await expect(h.as(BIA, "select pay_invoice($1,$2,$3,100,$4)", [randomUUID(), acc.card, acc.bank, DAY])).rejects.toThrow("account_not_found");
  });

  it("antecipar traz as últimas parcelas para hoje e o desconto volta como estorno", async () => {
    const now = await today();
    const group = await installments(100_000, 5, now);
    const anticipate = (count: number, discount: number, op = randomUUID()) =>
      value<number>(ANA, "select anticipate_installments($1,$2,$3,$4)", [op, group, count, discount]);
    await expect(anticipate(5, 0)).rejects.toThrow("invalid_anticipation");
    await expect(anticipate(0, 0)).rejects.toThrow("invalid_anticipation");
    await expect(anticipate(2, 40_000)).rejects.toThrow("invalid_discount");
    const op = randomUUID();
    expect(await anticipate(2, 500, op)).toBe(2);
    expect(await anticipate(2, 500, op)).toBe(0);
    const after = await parts(group);
    expect(after.filter((p) => p.day === now).map((p) => p.no)).toEqual([1, 4, 5]);
    expect(Number(await value(ANA, "select sum(amount_cents) from transactions where refund_of = $1", [after[0]!.id]))).toBe(500);
    await expect(h.as(BIA, "select anticipate_installments($1,$2,1)", [randomUUID(), group])).rejects.toThrow("transaction_not_found");
  });
});

describe("edição com histórico", () => {
  it("guarda como era antes, só quando algo muda, e só para quem é dono", async () => {
    const id = await expense(1_000);
    await edit(id, { cents: 2_000, category: "Lazer" });
    await edit(id, { cents: 2_000, category: "Lazer" });
    expect(await history(id)).toMatchObject([{ before: { amount_cents: -1000, category: "Compras" } }]);
    expect(await rows(BIA, "select * from transaction_history")).toEqual([]);
    await expect(h.as(ANA, "delete from transaction_history")).rejects.toThrow(/permission denied/);
  });

  it("edita as duas pontas de uma transferência", async () => {
    const pair = await value<string>(ANA, "select add_transfer($1,$2,$3,5000,$4)", [randomUUID(), acc.bank, acc.savings, DAY]);
    const id = await value<string>(ANA, "select id from transactions where transfer_id = $1 and amount_cents > 0", [pair]);
    const before = [await balance(acc.bank), await balance(acc.savings), await balance(acc.card)];
    await edit(id, { cents: 7_000 });
    expect([await balance(acc.bank), await balance(acc.savings)]).toEqual([before[0]! - 2_000, before[1]! + 2_000]);
    await edit(id, { to: acc.card });
    expect([await balance(acc.savings), await balance(acc.card)]).toEqual([before[1]! - 5_000, before[2]! + 7_000]);
    await expect(edit(id, { to: acc.bank })).rejects.toThrow("same_account");
    await expect(edit(id, { to: acc.bia })).rejects.toThrow("account_not_found");
  });

  it("no recebimento muda conta, data e descrição, não o valor", async () => {
    await h.as(ANA, "insert into receivables (owner_id, debtor_name, amount_cents) values ($1,'Rui',900)", [ANA]);
    const receivable = await value<string>(ANA, "select id from receivables where debtor_name = 'Rui' and settled_at is null and source_transaction_id is null");
    const id = await value<string>(ANA, "select settle_receivable($1,$2,$3)", [receivable, acc.bank, DAY]);
    await expect(edit(id, { cents: 800 })).rejects.toThrow("not_editable");
    await expect(edit(id, { account: acc.card })).rejects.toThrow("invalid_account");
    await edit(id, { account: acc.savings, description: "Pix do Rui" });
    expect(await value(ANA, "select description from transactions where id = $1", [id])).toBe("Pix do Rui");
  });

  it("corrige o valor de uma parcela, sem mudar a data", async () => {
    const group = await installments(900, 3, DAY);
    const [, two] = await parts(group);
    await edit(two!.id, { cents: 350 });
    expect((await parts(group)).map((p) => p.cents)).toEqual([300, 350, 300]);
    await expect(edit(two!.id, { day: DAY })).rejects.toThrow("not_editable");
  });
});

describe("contas e receitas que se repetem", () => {
  const bill = async (data: object, due: string) => {
    const id = randomUUID();
    await h.as(ANA, "insert into items (id, space_id, owner_id, kind, title, due_at, data) values ($1,$2,$3,'bill','Conta',$4,$5)",
      [id, personal, ANA, `${due}T12:00:00-03:00`, JSON.stringify({ amount_cents: 1000, category: "Moradia", ...data })]);
    return id;
  };
  const pay = (id: string, account = acc.bank) => value<string>(ANA, "select pay_bill($1,$2,$3)", [id, account, DAY]);
  const following = async (id: string) =>
    (await admin<{ id: string; due: string; data: Record<string, unknown> }>(
      "select id, to_char(due_at at time zone 'America/Sao_Paulo','YYYY-MM-DD') as due, data from items where previous_bill_id = $1", [id]))[0];

  const rules: BillRule[] = [
    { repeat: "weekly" }, { repeat: "weekly", every: 2 }, { repeat: "monthly" },
    { repeat: "monthly", every: 3 }, { repeat: "yearly" }, { repeat: "monthly", until: "2026-03-01" },
  ];

  it.each(rules)("banco e app calculam o mesmo vencimento: %j", async (rule) => {
    for (const due of ["2026-01-31", "2026-02-28", "2028-02-29", "2026-12-29"]) {
      const anchor = Number(due.slice(8));
      const [row] = await admin<{ next: string | null }>(
        "select to_char(next_bill_due($1,$2) at time zone 'America/Sao_Paulo','YYYY-MM-DD') as next",
        [`${due}T12:00:00-03:00`, JSON.stringify({ ...rule, repeat_day: anchor })]);
      expect(row!.next, due).toBe(nextBillDay(due, rule, anchor));
    }
  });

  it("pagar cria a seguinte da regra, sem a pausa; desfazer remove", async () => {
    const id = await bill({ repeat: "weekly", every: 2, paused: true }, "2026-01-05");
    const paid = await pay(id);
    expect(await following(id)).toMatchObject({ due: "2026-01-19" });
    expect((await following(id))!.data.paused).toBeUndefined();
    await undo(paid);
    expect(await following(id)).toBeUndefined();
  });

  it("desfazer mantém a seguinte cujo vencimento foi mudado", async () => {
    const id = await bill({ repeat: "monthly", repeat_day: 5 }, "2026-01-05");
    const paid = await pay(id);
    await h.as(ANA, "update items set due_at = '2026-02-20T15:00:00Z' where id = $1", [(await following(id))!.id]);
    await undo(paid);
    expect(await following(id)).toBeDefined();
  });

  it("na data final, não cria outra", async () => {
    const id = await bill({ repeat: "monthly", repeat_day: 5, until: "2026-01-31" }, "2026-01-05");
    await pay(id);
    expect(await following(id)).toBeUndefined();
  });

  it("receita esperada vira receita ao ser recebida, nunca no cartão", async () => {
    const id = await bill({ income: true, category: "Salário", repeat: "monthly", repeat_day: 5 }, "2026-01-05");
    await expect(pay(id, acc.card)).rejects.toThrow("invalid_account");
    const before = await balance(acc.bank);
    const entry = await pay(id);
    expect(await balance(acc.bank)).toBe(before + 1000);
    expect(await value(ANA, "select kind::text from transactions where id = $1", [entry])).toBe("income");
    expect((await following(id))!.data.income).toBe(true);
  });

  it.each([{ repeat: "daily" }, { repeat: "monthly" }, { repeat: "weekly", every: 0 }, { repeat: "weekly", until: "x" }, { income: false }, { paused: "sim" }])(
    "recusa %j",
    async (data) => {
      await expect(bill(data, "2026-01-05")).rejects.toThrow(/bill_repeat_is_valid/);
    },
  );
});

describe("meta: retirar", () => {
  it("diminui o guardado, devolve o dinheiro e não passa do que há", async () => {
    await h.as(ANA, "insert into goals (owner_id, name, target_cents) values ($1,'Viagem',100000)", [ANA]);
    const goal = await value<string>(ANA, "select id from goals where name = 'Viagem'");
    const saved = async () => Number(await value(ANA, "select saved_cents from goal_progress where id = $1", [goal]));
    await h.as(ANA, "select contribute_goal($1,$2,$3,$4,30000,$5)", [randomUUID(), goal, acc.bank, acc.savings, DAY]);
    const withdraw = (cents: number, op = randomUUID()) =>
      h.as(ANA, "select withdraw_goal($1,$2,$3,$4,$5,$6)", [op, goal, acc.savings, acc.bank, cents, DAY]);
    await expect(withdraw(30_001)).rejects.toThrow("withdraw_too_large");
    const op = randomUUID();
    await withdraw(10_000, op);
    await withdraw(10_000, op);
    expect(await saved()).toBe(20_000);
    const transfer = await value<string>(ANA, "select id from transactions where client_op_id = $1", [op]);
    await edit(transfer, { cents: 5_000 });
    expect(await saved()).toBe(25_000);
    await expect(edit(transfer, { account: acc.bank, to: acc.savings })).rejects.toThrow("not_editable");
    await undo(transfer);
    expect(await saved()).toBe(30_000);
  });
});

describe("arquivar conta", () => {
  it("só com saldo zero; depois não recebe lançamentos, e volta quando quiser", async () => {
    const id = randomUUID();
    await h.as(ANA, "insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$2,'Antiga','checking',100)", [id, ANA]);
    const archive = (on: boolean, user = ANA) => h.as(user, "select set_account_archived($1,$2)", [id, on]);
    await expect(archive(true)).rejects.toThrow("account_not_empty");
    await expense(100, id);
    await expect(archive(true, BIA)).rejects.toThrow("account_not_found");
    await archive(true);
    await expect(expense(100, id)).rejects.toThrow("account_not_found");
    await archive(false);
    await expense(100, id);
  });

  it("cartão com adicional ativo não é arquivado", async () => {
    const main = randomUUID();
    await h.as(ANA, "insert into accounts (id, owner_id, name, kind) values ($1,$2,'Principal','credit_card')", [main, ANA]);
    await h.as(ANA, "insert into accounts (owner_id, name, kind, parent_id) values ($1,'Filho','credit_card',$2)", [ANA, main]);
    await expect(h.as(ANA, "select set_account_archived($1,true)", [main])).rejects.toThrow("has_additional_cards");
  });
});

describe("permissões e exclusão da conta", () => {
  it("funções internas e acesso sem sessão são negados", async () => {
    for (const call of ["closing_in(current_date,1)", "installment_day(current_date,1,1)", "next_bill_due(now(),'{}'::jsonb)"]) {
      await expect(rows(ANA, `select ${call}`)).rejects.toThrow(/permission denied/);
    }
    for (const call of ["add_refund(null,null,1,current_date)", "set_account_archived(null,true)", "pay_invoice(null,null,null,1,current_date)"]) {
      await expect(rows(null, `select ${call}`)).rejects.toThrow(/permission denied/);
    }
    await expect(rows(null, "select * from transaction_history")).rejects.toThrow(/permission denied/);
    await expect(rows(null, "select * from account_balances")).rejects.toThrow(/permission denied/);
    expect(await rows(BIA, "select id from account_balances where owner_id = $1", [ANA])).toEqual([]);
  });

  it("excluir a conta apaga estornos, histórico e cartões adicionais", async () => {
    await refund(await expense(500), 100);
    await h.as(ANA, "select delete_my_account()");
    for (const table of ["accounts", "transactions", "transaction_history"]) {
      expect(await admin(`select 1 from ${table} where owner_id = $1`, [ANA])).toEqual([]);
    }
  });
});
