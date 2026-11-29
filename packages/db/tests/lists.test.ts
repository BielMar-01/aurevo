import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { nextTaskDay, type TaskRepeat } from "../../core/src/recurrence";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
let personal: string;

const rows = async <T = Record<string, string>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;

async function add(kind: string, data: object, due: string | null = null) {
  const id = randomUUID();
  await h.as(ANA, "insert into items (id, space_id, owner_id, kind, title, due_at, data) values ($1,$2,$3,$4,$5,$6,$7)",
    [id, personal, ANA, kind, `Item ${id}`, due && `${due}T12:00:00-03:00`, JSON.stringify(data)]);
  return id;
}
const task = (repeat: TaskRepeat, due: string) =>
  add("task", { repeat, ...(repeat === "monthly" ? { repeat_day: Number(due.slice(8)) } : {}) }, due);
const setDone = async (id: string, doneAt: string | null, next: string | null = randomUUID(), user = ANA) =>
  (await rows<{ ok: boolean }>(user, "select set_item_done($1,$2,$3) as ok", [id, doneAt, next]))[0]!.ok;
const successors = (id: string) =>
  rows<{ id: string; due: string; open: boolean; deleted: boolean }>(ANA,
    `select id, to_char(due_at at time zone 'America/Sao_Paulo', 'YYYY-MM-DD HH24:MI') as due,
            done_at is null as open, deleted_at is not null as deleted
       from items where previous_task_id = $1`, [id]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
  personal = (await rows(ANA, "select id from spaces where kind = 'personal'"))[0]!.id!;
});

describe("tarefa repetida", () => {
  it.each([
    ["daily", "2026-11-10", "2026-11-10"],
    ["daily", "2026-11-01", "2026-11-10"],
    ["daily", "2026-11-15", "2026-11-10"],
    ["weekly", "2026-10-06", "2026-11-10"],
    ["weekly", "2026-12-29", "2026-12-29"],
    ["monthly", "2026-01-31", "2026-01-31"],
    ["monthly", "2026-08-31", "2027-02-28"],
    ["daily", "1900-01-01", "2026-12-31"],
  ] as const)("%s de %s concluída em %s cai no mesmo dia que o app calcula", async (repeat, due, doneDay) => {
    const id = await task(repeat, due);
    // 23h em São Paulo ainda é o mesmo dia, mesmo já sendo o dia seguinte em UTC.
    await setDone(id, `${doneDay}T23:00:00-03:00`);
    const expected = nextTaskDay(due, { repeat }, Number(due.slice(8)), doneDay);
    expect(await successors(id)).toMatchObject([{ due: `${expected} 12:00`, open: true }]);
  });

  it("usa o id enviado pelo aparelho e reenviar não duplica", async () => {
    const id = await task("daily", "2026-11-10");
    const next = randomUUID();
    await setDone(id, "2026-11-10T15:00:00Z", next);
    await setDone(id, "2026-11-10T15:00:00Z", next);
    await setDone(id, "2026-11-10T16:00:00Z", randomUUID());
    expect(await successors(id)).toMatchObject([{ id: next }]);
  });

  it("reabrir remove a próxima intocada e concluir de novo a recria", async () => {
    const id = await task("weekly", "2026-11-10");
    await setDone(id, "2026-11-10T15:00:00Z");
    expect(await setDone(id, null, null)).toBe(true);
    expect(await successors(id)).toEqual([]);
    await setDone(id, "2026-11-10T15:00:00Z");
    expect(await successors(id)).toHaveLength(1);
  });

  it("reabrir mantém a próxima já concluída", async () => {
    const id = await task("daily", "2026-11-10");
    await setDone(id, "2026-11-10T15:00:00Z");
    const [next] = await successors(id);
    await setDone(next!.id, "2026-11-11T15:00:00Z");
    await setDone(id, null, null);
    expect(await successors(id)).toMatchObject([{ id: next!.id, open: false }]);
  });

  it("excluir a próxima encerra a repetição", async () => {
    const id = await task("daily", "2026-11-10");
    await setDone(id, "2026-11-10T15:00:00Z");
    const [next] = await successors(id);
    await h.as(ANA, "update items set deleted_at = now() where id = $1", [next!.id]);
    await setDone(id, null, null);
    await setDone(id, "2026-11-10T15:00:00Z");
    expect(await successors(id)).toMatchObject([{ id: next!.id, deleted: true }]);
  });

  it("tarefa comum só é marcada", async () => {
    const id = await add("task", {});
    expect(await setDone(id, "2026-11-10T15:00:00Z")).toBe(true);
    expect(await successors(id)).toEqual([]);
  });

  it("não marca o que é de outra pessoa, excluído ou de outro tipo", async () => {
    const mine = await task("daily", "2026-11-10");
    expect(await setDone(mine, "2026-11-10T15:00:00Z", randomUUID(), BIA)).toBe(false);
    expect(await successors(mine)).toEqual([]);
    expect(await setDone(await add("habit", {}), "2026-11-10T15:00:00Z")).toBe(false);
    await h.as(ANA, "update items set deleted_at = now() where id = $1", [mine]);
    expect(await setDone(mine, "2026-11-10T15:00:00Z")).toBe(false);
  });

  it("um id de próxima já usado não desfaz a conclusão", async () => {
    const other = await add("task", {});
    const id = await task("daily", "2026-11-10");
    await setDone(id, "2026-11-10T15:00:00Z", other);
    expect(await rows(ANA, "select done_at is not null as done from items where id = $1", [id])).toEqual([{ done: true }]);
  });

  it.each([
    [{ repeat: "yearly" }, "2026-11-10"],
    [{ repeat: "daily" }, null],
    [{ repeat: "monthly" }, "2026-11-10"],
    [{ repeat: "monthly", repeat_day: 32 }, "2026-11-10"],
    [{ repeat: null }, "2026-11-10"],
  ])("recusa repetição inválida %j", async (data, due) => {
    await expect(add("task", data, due)).rejects.toThrow(/task_repeat_is_valid/);
  });

  it("exige sessão e esconde a função de datas", async () => {
    await expect(rows(null, "select set_item_done($1,now())", [randomUUID()])).rejects.toThrow(/permission denied/);
    await expect(rows(ANA, `select next_task_due(now(),'{"repeat":"daily"}'::jsonb,now())`)).rejects.toThrow(/permission denied/);
  });
});

describe("itens de lista", () => {
  it.each([{ list: "market" }, { list: "house", price_cents: null }, { list: "wishes", price_cents: 0 }])(
    "aceita %j",
    async (data) => {
      await expect(add("list_item", data)).resolves.toBeTruthy();
    },
  );

  it.each([{}, { list: "outra" }, { list: null }, { list: "market", price_cents: -1 }, { list: "market", price_cents: 1.5 }, { list: "market", price_cents: "10" }])(
    "recusa %j",
    async (data) => {
      await expect(add("list_item", data)).rejects.toThrow(/list_item_is_valid/);
    },
  );

  it("marca e desmarca, e outra pessoa não vê", async () => {
    const id = await add("list_item", { list: "market", price_cents: 500 });
    expect(await setDone(id, "2026-11-10T15:00:00Z", null)).toBe(true);
    expect(await setDone(id, null, null)).toBe(true);
    expect(await rows(BIA, "select 1 from items where id = $1", [id])).toEqual([]);
  });
});

describe("aparelho com versão antiga", () => {
  it("concluir sem informar o id da próxima não encerra a repetição", async () => {
    const id = await task("daily", "2026-11-10");
    await setDone(id, "2026-11-10T15:00:00Z", null);
    expect(await successors(id)).toHaveLength(1);
  });
});
