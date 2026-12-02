import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const bank: Record<string, string> = {};
const card: Record<string, string> = {};

const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const today = async () => (await admin<{ d: string }>("select (now() at time zone 'America/Sao_Paulo')::date::text as d"))[0]!.d;
const row = (more: Record<string, unknown> = {}) => ({
  op: randomUUID(), kind: "expense", amountCents: 4590, day: "2026-01-10", category: "Mercado", description: "Compra", ...more,
});
type Result = { imported: number; existing: number; failed: { op: string; error: string }[] };
const importRows = async (user: string, account: string, rows: unknown): Promise<Result> =>
  (await h.as<{ r: Result }>(user, "select import_entries($1, $2) as r", [account, JSON.stringify(rows)])).rows[0]!.r;
const balance = async (user: string, id: string) =>
  Number((await h.as<{ b: string }>(user, "select balance_cents as b from account_balances where id = $1", [id])).rows[0]!.b);
const count = async (account: string) =>
  Number((await admin<{ n: string }>("select count(*) as n from transactions where account_id = $1", [account]))[0]!.n);

beforeAll(async () => {
  h = await createDatabase();
  for (const id of [ANA, BIA]) {
    await h.createUser(id, id === ANA ? "Ana" : "Bia");
    bank[id] = randomUUID();
    card[id] = randomUUID();
    await h.as(id, "insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$3,'Banco','checking',100000), ($2,$3,'Cartão','credit_card',0)", [bank[id], card[id], id]);
  }
});

describe("importar um extrato", () => {
  it("cria cada linha como um lançamento comum, e o saldo acompanha", async () => {
    const result = await importRows(ANA, bank[ANA]!, [
      row({ amountCents: 4590 }),
      row({ kind: "income", amountCents: 300000, category: "Salário", description: "Salário" }),
      row({ description: "" }),
    ]);
    expect(result).toEqual({ imported: 3, existing: 0, failed: [] });
    expect(await balance(ANA, bank[ANA]!)).toBe(100000 - 4590 + 300000 - 4590);
    const [first] = await admin<{ amount_cents: number; kind: string; category: string; description: string | null }>(
      "select amount_cents, kind, category, description from transactions where account_id=$1 and description = 'Compra'", [bank[ANA]]);
    expect([first!.amount_cents, first!.kind, first!.category]).toEqual([-4590, "expense", "Mercado"]);
    expect((await admin("select 1 from transactions where account_id=$1 and description is null", [bank[ANA]])).length).toBe(1);
  });

  it("importar de novo as mesmas linhas não duplica", async () => {
    const rows = [row(), row({ amountCents: 100 })];
    expect(await importRows(ANA, bank[ANA]!, rows)).toEqual({ imported: 2, existing: 0, failed: [] });
    const before = await count(bank[ANA]!);
    expect(await importRows(ANA, bank[ANA]!, rows)).toEqual({ imported: 0, existing: 2, failed: [] });
    expect(await count(bank[ANA]!)).toBe(before);
  });

  it("uma linha com problema não derruba as outras, e volta o motivo", async () => {
    const future = row({ day: "2999-01-01" });
    const bad = row({ amountCents: 0 });
    const noCategory = row({ category: " " });
    const good = row({ description: "Boa" });
    const result = await importRows(ANA, bank[ANA]!, [future, bad, noCategory, good]);
    expect(result.imported).toBe(1);
    expect(result.failed.map((f) => f.op).sort()).toEqual([future.op, bad.op, noCategory.op].sort());
    expect(result.failed.find((f) => f.op === future.op)!.error).toMatch(/invalid_date/);
    expect(result.failed.find((f) => f.op === noCategory.op)!.error).toMatch(/category_required/);
    expect((await admin("select 1 from transactions where client_op_id=$1", [good.op])).length).toBe(1);
  });

  it("recusa linhas fora do formato", async () => {
    const odd = [
      row({ op: "x" }), row({ kind: "transfer" }), row({ amountCents: "10" }), row({ day: "10/01/2026" }),
      { ...row(), extra: 1 }, "texto",
    ];
    const result = await importRows(ANA, bank[ANA]!, odd);
    expect(result.imported).toBe(0);
    expect(result.failed).toHaveLength(odd.length);
  });

  it("limita o lote, e exige uma conta da própria pessoa", async () => {
    await expect(importRows(ANA, bank[ANA]!, [])).rejects.toThrow(/invalid_rows/);
    await expect(importRows(ANA, bank[ANA]!, Array.from({ length: 201 }, () => row()))).rejects.toThrow(/invalid_rows/);
    await expect(importRows(ANA, bank[ANA]!, { a: 1 })).rejects.toThrow(/invalid_rows/);
    await expect(importRows(BIA, bank[ANA]!, [row()])).rejects.toThrow(/account_not_found/);
    await expect(h.as(null, "select import_entries($1,'[]')", [bank[ANA]])).rejects.toThrow(/permission denied/);
  });

  it("serve para cartão de crédito, e o identificador de outra pessoa não atrapalha", async () => {
    const shared = row({ description: "Mesma linha" });
    expect(await importRows(ANA, card[ANA]!, [shared])).toMatchObject({ imported: 1 });
    expect(await balance(ANA, card[ANA]!)).toBe(-4590);
    // O mesmo identificador na conta de outra pessoa é recusado pelo banco: não vaza que existe.
    const other = await importRows(BIA, bank[BIA]!, [shared]);
    expect(other.imported + other.existing + other.failed.length).toBe(1);
    expect(await count(bank[BIA]!)).toBe(other.imported);
  });
});
