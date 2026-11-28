import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { nextMonthlyDay } from "../../core/src/recurrence";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const ACCOUNT = "a0000000-0000-0000-0000-000000000001";
const DAY = "2026-01-10";

let h: Awaited<ReturnType<typeof createDatabase>>;
let personal: string;

const rows = async <T = Record<string, string>>(user: string, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;

async function bill(due: string, data: object = { amount_cents: 1000, repeat: "monthly", repeat_day: Number(due.slice(8)) }) {
  const id = randomUUID();
  await h.as(ANA, "insert into items (id, space_id, owner_id, kind, title, due_at, data) values ($1,$2,$3,'bill',$4,$5,$6)",
    [id, personal, ANA, `Conta ${id}`, `${due}T12:00:00-03:00`, JSON.stringify(data)]);
  return id;
}
const pay = async (id: string) =>
  (await rows<{ pay_bill: string | null }>(ANA, "select pay_bill($1,$2,$3)", [id, ACCOUNT, DAY]))[0]!.pay_bill;
const undo = (id: string) => h.as(ANA, "select delete_transaction($1)", [id]);
const successors = (id: string) =>
  rows<{ id: string; day: string; open: boolean; cents: string; deleted: boolean }>(ANA,
    `select id, to_char(due_at at time zone 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI') as day,
            done_at is null as open, data->>'amount_cents' as cents, deleted_at is not null as deleted
       from items where previous_bill_id = $1`, [id]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
  await h.as(ANA, "insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$2,'Banco','checking',500000)", [ACCOUNT, ANA]);
  personal = (await rows(ANA, "select id from spaces where kind = 'personal'"))[0]!.id!;
});

describe("conta mensal", () => {
  it.each([
    ["2026-01-31", 31],
    ["2026-02-28", 31],
    ["2028-01-30", 30],
    ["2026-12-05", 5],
    ["2026-04-30", 30],
  ])("pagar a de %s cria a seguinte no mesmo dia que o app calcula", async (due, anchor) => {
    const id = await bill(due, { amount_cents: 1000, repeat: "monthly", repeat_day: anchor });
    await pay(id);
    await pay(id);
    expect(await successors(id)).toMatchObject([
      { day: `${nextMonthlyDay(due, anchor)} 12:00`, open: true, cents: "1000" },
    ]);
  });

  it("conta sem repetição não cria outra", async () => {
    const id = await bill("2026-01-05", { amount_cents: 1000 });
    await pay(id);
    expect(await successors(id)).toEqual([]);
  });

  it("desfazer remove a seguinte intocada, e pagar de novo a recria", async () => {
    const id = await bill("2026-01-05");
    await undo((await pay(id))!);
    expect(await successors(id)).toEqual([]);
    await pay(id);
    expect(await successors(id)).toHaveLength(1);
  });

  it("desfazer mantém a seguinte que foi alterada, sem criar outra ao repagar", async () => {
    const id = await bill("2026-01-05");
    const payment = (await pay(id))!;
    const [next] = await successors(id);
    await h.as(ANA, "update items set data = jsonb_set(data, '{amount_cents}', '1500') where id = $1", [next!.id]);
    await undo(payment);
    await pay(id);
    expect(await successors(id)).toMatchObject([{ id: next!.id, cents: "1500" }]);
  });

  it("desfazer não apaga uma seguinte que já foi paga", async () => {
    const id = await bill("2026-01-05");
    const first = (await pay(id))!;
    const [next] = await successors(id);
    await pay(next!.id);
    await undo(first);
    expect(await successors(id)).toMatchObject([{ id: next!.id, open: false }]);
  });

  it("excluir a seguinte encerra a repetição, mesmo desfazendo e repagando", async () => {
    const id = await bill("2026-01-05");
    const payment = (await pay(id))!;
    const [next] = await successors(id);
    await h.as(ANA, "update items set deleted_at = now() where id = $1", [next!.id]);
    await undo(payment);
    await pay(id);
    expect(await successors(id)).toMatchObject([{ id: next!.id, deleted: true }]);
  });

  it("outra pessoa não ocupa a vaga da minha próxima conta", async () => {
    const id = await bill("2026-01-05");
    const space = (await rows(BIA, "select id from spaces where kind = 'personal'"))[0]!.id;
    await h.as(BIA, "insert into items (space_id, owner_id, kind, title, due_at, data, previous_bill_id) values ($1,$2,'bill','x',now(),'{\"amount_cents\":1}',$3)", [space, BIA, id]);
    await pay(id);
    expect(await successors(id)).toHaveLength(1);
  });

  it.each([
    { repeat: "weekly", repeat_day: 5 },
    { repeat: "monthly" },
    { repeat: "monthly", repeat_day: 0 },
    { repeat: "monthly", repeat_day: 32 },
    { repeat: "monthly", repeat_day: 1.5 },
    { repeat: "monthly", repeat_day: "5" },
    { repeat: null },
  ])("recusa repetição inválida %j", async (repeat) => {
    await expect(bill("2026-01-05", { amount_cents: 1000, ...repeat })).rejects.toThrow(/bill_repeat_is_valid/);
  });

  it("a função do vencimento não pode ser chamada direto", async () => {
    await expect(h.as(ANA, "select next_monthly_due(now(), 1)")).rejects.toThrow(/permission denied/);
  });
});
