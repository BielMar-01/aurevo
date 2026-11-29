import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const CAIO = "00000000-0000-0000-0000-00000000000c";
const DUDA = "00000000-0000-0000-0000-00000000000d";
const DAY = "2026-01-10";

let h: Awaited<ReturnType<typeof createDatabase>>;
let couple: string;
const accounts: Record<string, string> = {};

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;

const personalOf = (user: string) => value<string>(user, "select id from spaces where kind = 'personal'");
async function addItem(user: string, space: string, kind: string, shared: boolean, data: object = {}, due: string | null = null) {
  const id = randomUUID();
  await h.as(user, "insert into items (id, space_id, owner_id, kind, visibility, title, data, due_at) values ($1,$2,$3,$4,$5,$6,$7,$8)",
    [id, space, user, kind, shared ? "shared" : "private", `Item ${id}`, JSON.stringify(data), due]);
  return id;
}
const sees = async (user: string, id: string) => (await rows(user, "select 1 from items where id = $1", [id])).length === 1;
const expense = (user: string, cents: number, extra: { couple?: boolean; day?: string; debtor?: string; other?: number } = {}) =>
  value<string>(user, "select add_entry($1,$2,'expense',$3,$4,'Mercado','Compra',$5,$6,$7)", [
    randomUUID(), accounts[user], cents, extra.day ?? DAY, extra.debtor ?? null, extra.other ?? 0, extra.couple ?? true,
  ]);
const balances = (user: string) =>
  rows<{ month: string; mine: number; theirs: number; pending: number }>(user,
    "select to_char(month,'YYYY-MM') as month, my_cents::int as mine, partner_cents::int as theirs, pending_cents::int as pending from couple_balances($1)", [couple]);
const settle = (user: string, month: string, expected: number) =>
  h.as(user, "select settle_couple($1,$2,$3)", [couple, `${month}-01`, expected]);
const join = async (host: string, guest: string, space: string) => {
  const code = await value<string>(host, "select create_invite($1)", [space]);
  await h.as(guest, "select accept_invite($1)", [code]);
};

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"], [CAIO, "Caio"], [DUDA, "Duda"]] as const) {
    await h.createUser(id, name);
    accounts[id] = randomUUID();
    await h.as(id, "insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$2,$3,'checking',100000)", [accounts[id], id, `Banco de ${name}`]);
  }
});

describe("criar e convidar", () => {
  it("criar duas vezes devolve o mesmo espaço", async () => {
    couple = await value<string>(ANA, "select create_couple_space()");
    expect(await value(ANA, "select create_couple_space()")).toBe(couple);
  });

  it("não há despesa nem acerto antes de existir um par", async () => {
    await expect(expense(ANA, 1000)).rejects.toThrow("no_partner");
    await expect(balances(ANA)).rejects.toThrow("no_partner");
  });

  it("gerar um convite cancela o anterior e o código é imprevisível", async () => {
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push(await value<string>(ANA, "select create_invite($1)", [couple]));
    for (const code of codes) expect(code).toMatch(/^AUR-[A-HJ-NP-Z2-9]{8}$/);
    expect(new Set(codes).size).toBe(4);
    await expect(h.as(BIA, "select accept_invite($1)", [codes[0]])).rejects.toThrow("invite_unavailable");
    expect(await rows(BIA, "select * from preview_invite($1)", [codes[3]!.toLowerCase()])).toMatchObject([{ space_kind: "couple", inviter_name: "Ana" }]);
  });

  it("quem criou um espaço ainda vazio entra no do outro, e o vazio é descartado", async () => {
    const empty = await value<string>(BIA, "select create_couple_space()");
    await join(ANA, BIA, couple);
    expect(await admin("select 1 from spaces where id = $1", [empty])).toEqual([]);
    expect(await value(BIA, "select create_couple_space()")).toBe(couple);
  });

  it("quem já tem par não entra em outro casal", async () => {
    const other = await value<string>(CAIO, "select create_couple_space()");
    const code = await value<string>(CAIO, "select create_invite($1)", [other]);
    await expect(h.as(BIA, "select accept_invite($1)", [code])).rejects.toThrow("already_in_couple");
  });

  it("casal completo não gera mais convite", async () => {
    await expect(h.as(ANA, "select create_invite($1)", [couple])).rejects.toThrow("space_full");
  });
});

describe("itens do casal", () => {
  let personal: string;
  beforeAll(async () => {
    personal = await personalOf(ANA);
  });

  it("quem entra vê o compartilhado e nunca o que é só da outra pessoa", async () => {
    const shared = await addItem(ANA, couple, "task", true);
    const mine = await addItem(ANA, personal, "task", false);
    expect(await sees(BIA, shared)).toBe(true);
    expect(await sees(BIA, mine)).toBe(false);
    expect(await sees(CAIO, shared)).toBe(false);
  });

  it("os dois marcam e tiram itens da lista compartilhada", async () => {
    const id = await addItem(ANA, couple, "list_item", true, { list: "market" });
    expect(await value(BIA, "select set_item_done($1, now())", [id])).toBe(true);
    const removed = await h.as(BIA, "update items set deleted_at = now() where id = $1", [id]);
    expect(removed.affectedRows).toBe(1);
  });

  it("repetida concluída pela outra pessoa continua sendo de quem criou", async () => {
    const id = await addItem(ANA, couple, "task", true, { repeat: "daily" }, "2026-01-10T12:00:00-03:00");
    await h.as(BIA, "select set_item_done($1, '2026-01-10T15:00:00Z')", [id]);
    const next = await admin<{ owner_id: string; space_id: string; visibility: string }>("select owner_id, space_id, visibility from items where previous_task_id = $1", [id]);
    expect(next).toEqual([{ owner_id: ANA, space_id: couple, visibility: "shared" }]);
    await h.as(BIA, "select set_item_done($1, null)", [id]);
    expect(await admin("select 1 from items where previous_task_id = $1", [id])).toEqual([]);
  });

  it("compartilhar e voltar a ser só seu é imediato", async () => {
    const id = await addItem(ANA, personal, "list_item", false, { list: "wishes" });
    expect(await value(ANA, "select move_item($1, true)", [id])).toBe(true);
    expect(await sees(BIA, id)).toBe(true);
    expect(await value(ANA, "select move_item($1, false)", [id])).toBe(true);
    expect(await sees(BIA, id)).toBe(false);
    expect(await admin("select space_id, visibility from items where id = $1", [id])).toEqual([{ space_id: personal, visibility: "private" }]);
  });

  it("só quem criou muda quem vê, e a exceção não fica ligada", async () => {
    const id = await addItem(ANA, couple, "task", true);
    expect(await value(BIA, "select move_item($1, false)", [id])).toBe(false);
    await expect(h.as(ANA, "update items set space_id = $2 where id = $1", [id, personal])).rejects.toThrow("immutable_column");
  });

  it("sem casal não há para onde compartilhar", async () => {
    const id = await addItem(DUDA, await personalOf(DUDA), "task", false);
    expect(await value(DUDA, "select move_item($1, true)", [id])).toBe(false);
  });
});

describe("despesas e acerto", () => {
  beforeAll(async () => {
    await expense(ANA, 14_001);
    await expense(BIA, 4_000);
    await expense(ANA, 99_999, { couple: false });
  });

  it("cada lado vê o mesmo acerto, com sinal trocado e sem fração de centavo", async () => {
    expect(await balances(ANA)).toEqual([{ month: "2026-01", mine: 14_001, theirs: 4_000, pending: 5_000 }]);
    expect(await balances(BIA)).toEqual([{ month: "2026-01", mine: 4_000, theirs: 14_001, pending: -5_000 }]);
  });

  it("a outra pessoa não lê o lançamento nem a conta, só o resumo da despesa do casal", async () => {
    expect(await rows(BIA, "select 1 from transactions where owner_id = $1", [ANA])).toEqual([]);
    const list = await rows(BIA, "select * from couple_expenses($1)", [couple]);
    expect(list).toHaveLength(2);
    expect(Object.keys(list[0]!).sort()).toEqual(["amount_cents", "category", "description", "id", "mine", "my_part_cents", "occurred_on"]);
  });

  it("quem é de fora não vê nada", async () => {
    await expect(rows(CAIO, "select * from couple_expenses($1)", [couple])).rejects.toThrow("not_a_member");
    await expect(settle(CAIO, "2026-01", 5000)).rejects.toThrow("not_a_member");
    await expect(rows(ANA, "select * from couple_settlements")).rejects.toThrow(/permission denied/);
    await expect(rows(CAIO, "select pair_expenses($1,$2,$3,now())", [couple, ANA, BIA])).rejects.toThrow(/permission denied/);
    await expect(rows(CAIO, "select remove_from_space($1,$2)", [couple, ANA])).rejects.toThrow(/permission denied/);
  });

  it("não marca como acertado um valor que já mudou", async () => {
    await expect(settle(BIA, "2026-01", -4_000)).rejects.toThrow("settlement_changed");
  });

  it("marcar como acertado zera, uma vez só, sem mexer no dinheiro de ninguém", async () => {
    const before = await value(BIA, "select balance_cents from account_balances where id = $1", [accounts[BIA]]);
    await settle(BIA, "2026-01", -5_000);
    await settle(ANA, "2026-01", 5_000);
    expect((await balances(ANA))[0]!.pending).toBe(0);
    expect((await balances(BIA))[0]!.pending).toBe(0);
    expect(await admin("select from_user, to_user from couple_settlements")).toEqual([{ from_user: BIA, to_user: ANA }]);
    expect(await value(BIA, "select balance_cents from account_balances where id = $1", [accounts[BIA]])).toBe(before);
  });

  it("despesa nova depois do acerto volta a contar; desfazer tira", async () => {
    const id = await expense(BIA, 2_000);
    expect((await balances(ANA))[0]!.pending).toBe(-1_000);
    await h.as(BIA, "select delete_transaction($1)", [id]);
    expect((await balances(ANA))[0]!.pending).toBe(0);
  });

  it("marca e desmarca uma despesa já lançada, só de quem lançou", async () => {
    const id = await expense(ANA, 1_000, { couple: false });
    await expect(h.as(BIA, "select set_couple_expense($1, true)", [id])).rejects.toThrow("transaction_not_found");
    await h.as(ANA, "select set_couple_expense($1, true)", [id]);
    expect((await balances(ANA))[0]!.pending).toBe(500);
    await h.as(ANA, "select set_couple_expense($1, false)", [id]);
    expect((await balances(ANA))[0]!.pending).toBe(0);
  });

  it("não aceita despesa dividida com outra pessoa nem receita", async () => {
    await expect(expense(ANA, 1000, { debtor: "Gi", other: 500 })).rejects.toThrow("invalid_couple_expense");
    const split = await expense(ANA, 1000, { couple: false, debtor: "Gi", other: 500 });
    await expect(h.as(ANA, "select set_couple_expense($1, true)", [split])).rejects.toThrow("invalid_couple_expense");
    await expect(h.as(ANA, "select add_entry($1,$2,'income',1,$3,'Outros',null,null,0,true)", [randomUUID(), accounts[ANA], DAY])).rejects.toThrow("invalid_couple_expense");
  });

  it("chamada antiga de add_entry, sem o parâmetro do casal, continua valendo", async () => {
    await expect(h.as(CAIO, "select add_entry($1,$2,'expense',1,$3,'Outros')", [randomUUID(), accounts[CAIO], DAY])).resolves.toBeTruthy();
  });
});

describe("sair e entrar outra pessoa", () => {
  let fromAna: string;

  it("quando a dona sai, quem fica passa a ser dono e o compartilhado permanece", async () => {
    fromAna = await addItem(ANA, couple, "task", true);
    await h.as(ANA, "select leave_couple($1)", [couple]);
    expect(await admin("select owner_id from spaces where id = $1", [couple])).toEqual([{ owner_id: BIA }]);
    expect(await sees(BIA, fromAna)).toBe(true);
    await expect(rows(ANA, "select * from couple_expenses($1)", [couple])).rejects.toThrow("not_a_member");
    expect(await value(ANA, "select set_item_done($1, now())", [fromAna])).toBe(false);
  });

  it("um novo par não herda as despesas nem os acertos do anterior", async () => {
    await join(BIA, DUDA, couple);
    expect(await sees(DUDA, fromAna)).toBe(true);
    expect(await rows(DUDA, "select * from couple_expenses($1)", [couple])).toEqual([]);
    expect(await rows(BIA, "select * from couple_expenses($1)", [couple])).toEqual([]);
    expect(await balances(DUDA)).toEqual([]);
  });

  it("a última pessoa a sair apaga o espaço", async () => {
    await h.as(DUDA, "select leave_couple($1)", [couple]);
    await h.as(BIA, "select leave_couple($1)", [couple]);
    expect(await admin("select 1 from spaces where id = $1", [couple])).toEqual([]);
    expect(await admin("select 1 from transactions where couple_space_id is not null")).toEqual([]);
  });
});

describe("excluir a conta", () => {
  let shared: string;
  let privateItem: string;
  let repeating: string;

  beforeAll(async () => {
    couple = await value<string>(ANA, "select create_couple_space()");
    await join(ANA, BIA, couple);
    shared = await addItem(ANA, couple, "list_item", true, { list: "market" });
    privateItem = await addItem(ANA, await personalOf(ANA), "task", false);
    repeating = await addItem(ANA, couple, "task", true, { repeat: "daily" }, "2026-01-10T12:00:00-03:00");
    const habit = await addItem(ANA, await personalOf(ANA), "habit", false);
    await h.as(ANA, "insert into habit_checks (item_id, day, user_id) values ($1,$2,$3)", [habit, DAY, ANA]);
    await expense(ANA, 3_000);
    await expense(BIA, 1_000);
    await settle(BIA, "2026-01", -1_000);
    await expense(ANA, 200, { couple: false, debtor: "Gi", other: 100 });
    await h.as(ANA, "insert into money_settings (user_id) values ($1)", [ANA]);
    await h.as(ANA, "select delete_my_account()");
  });

  it("apaga a pessoa e tudo o que era pessoal", async () => {
    const left = await admin<{ n: number }>(
      `select (select count(*) from auth.users where id = $1)
            + (select count(*) from profiles where id = $1)
            + (select count(*) from spaces where owner_id = $1)
            + (select count(*) from space_members where user_id = $1)
            + (select count(*) from items where owner_id = $1)
            + (select count(*) from transactions where owner_id = $1)
            + (select count(*) from receivables where owner_id = $1)
            + (select count(*) from accounts where owner_id = $1)
            + (select count(*) from money_settings where user_id = $1)
            + (select count(*) from habit_checks where user_id = $1)
            + (select count(*) from couple_settlements where from_user = $1 or to_user = $1) as n`, [ANA]);
    expect(Number(left[0]!.n)).toBe(0);
    expect(await admin("select 1 from items where id = $1", [privateItem])).toEqual([]);
  });

  it("o compartilhado fica sem autor, e quem ficou continua usando", async () => {
    expect(await admin("select owner_id from items where id = $1", [shared])).toEqual([{ owner_id: null }]);
    expect(await sees(BIA, shared)).toBe(true);
    expect(await value(BIA, "select set_item_done($1, now())", [shared])).toBe(true);
    expect(await admin("select owner_id from spaces where id = $1", [couple])).toEqual([{ owner_id: BIA }]);
    expect(await admin("select display_name from space_members where space_id = $1 and user_id is null", [couple])).toEqual([{ display_name: "Ex-membro" }]);
  });

  it("repetida sem autor continua repetindo, sem duplicar", async () => {
    await h.as(BIA, "select set_item_done($1, '2026-01-10T15:00:00Z')", [repeating]);
    await h.as(BIA, "select set_item_done($1, '2026-01-10T16:00:00Z')", [repeating]);
    expect(await admin("select owner_id from items where previous_task_id = $1", [repeating])).toEqual([{ owner_id: null }]);
  });

  it("não afeta o dinheiro de quem ficou", async () => {
    expect(Number(await value(BIA, "select balance_cents from account_balances where id = $1", [accounts[BIA]]))).toBeLessThan(100000);
  });

  it("quem não tem casal também consegue excluir", async () => {
    await h.as(CAIO, "select delete_my_account()");
    expect(await admin("select 1 from profiles where id = $1", [CAIO])).toEqual([]);
  });

  it("anônimo não exclui ninguém", async () => {
    await expect(h.as(null, "select delete_my_account()")).rejects.toThrow(/permission denied/);
  });
});
