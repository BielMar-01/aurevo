import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const shift = async (n: number) =>
  (await rows<{ d: string }>(ANA, "select ((now() at time zone 'America/Sao_Paulo')::date + $1::int)::text as d", [n]))[0]!.d;
const write = (user: string, day: string, kind: string, body: string) =>
  h.as(user, "insert into journal_entries (user_id, day, kind, body) values ($1, $2::date, $3, $4)", [user, day, kind, body]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

describe("diário", () => {
  it("escreve hoje e num dia passado, uma vez por dia", async () => {
    const today = await shift(0);
    await write(ANA, today, "diary", "Hoje aprendi a esperar.");
    await write(ANA, await shift(-90), "diary", "Um dia antigo.");
    await expect(write(ANA, today, "diary", "De novo")).rejects.toThrow(/duplicate key/);
  });

  it("recusa dia que ainda não veio", async () => {
    await expect(write(ANA, await shift(1), "diary", "Amanhã")).rejects.toThrow(/row-level security/);
  });

  it("recusa texto vazio ou grande demais", async () => {
    const day = await shift(-1);
    await expect(write(ANA, day, "diary", "   ")).rejects.toThrow(/check/);
    await expect(write(ANA, day, "diary", "a".repeat(8001))).rejects.toThrow(/check/);
    await expect(write(ANA, day, "diary", "a".repeat(8000))).resolves.toBeTruthy();
  });

  it("recusa tipo desconhecido", async () => {
    await expect(write(ANA, await shift(-2), "outro", "x")).rejects.toThrow(/row-level security|check/);
  });

  it("edita o próprio texto, e a data da edição acompanha", async () => {
    const day = await shift(0);
    const before = (await rows<{ t: string }>(ANA, "select updated_at::text as t from journal_entries where user_id = $1 and day = $2::date and kind = 'diary'", [ANA, day]))[0]!.t;
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(await rows(ANA, "update journal_entries set body = 'Mudei de ideia.' where user_id = $1 and day = $2::date and kind = 'diary' returning body", [ANA, day])).toEqual([{ body: "Mudei de ideia." }]);
    const after = (await rows<{ t: string }>(ANA, "select updated_at::text as t from journal_entries where user_id = $1 and day = $2::date and kind = 'diary'", [ANA, day]))[0]!.t;
    expect(after > before).toBe(true);
  });

  it("não deixa mudar de dono nem mover o texto para o futuro", async () => {
    const day = await shift(0);
    await expect(h.as(ANA, "update journal_entries set user_id = $2 where user_id = $1 and day = $3::date", [ANA, BIA, day])).rejects.toThrow(/row-level security/);
    await expect(h.as(ANA, "update journal_entries set day = $2::date where user_id = $1 and day = $3::date", [ANA, await shift(5), day])).rejects.toThrow(/row-level security/);
  });
});

describe("diário: só de quem escreveu", () => {
  it("outra pessoa não vê, não muda e não apaga", async () => {
    expect(await rows(BIA, "select 1 from journal_entries")).toEqual([]);
    expect(await rows(BIA, "update journal_entries set body = 'invadido' returning 1")).toEqual([]);
    expect(await rows(BIA, "delete from journal_entries returning 1")).toEqual([]);
    expect(await rows(ANA, "select count(*)::int as n from journal_entries")).toEqual([{ n: 3 }]);
  });

  it("não escreve em nome de outra pessoa", async () => {
    await write(ANA, await shift(-3), "diary", "x");
    await expect(h.as(ANA, "insert into journal_entries (user_id, day, kind, body) values ($1, current_date, 'diary', 'x')", [BIA])).rejects.toThrow(/row-level security/);
  });

  it("sem sessão, nada", async () => {
    await expect(rows(null, "select * from journal_entries")).rejects.toThrow(/permission denied/);
  });

  it("a pessoa apaga o próprio texto", async () => {
    expect(await rows(ANA, "delete from journal_entries where user_id = $1 and day = $2::date and kind = 'diary' returning day", [ANA, await shift(-3)])).toHaveLength(1);
  });
});

describe("reflexão do devocional", () => {
  it("com o devocional desligado, não dá para guardar", async () => {
    await expect(write(BIA, await shift(0), "devotional", "Reflexão")).rejects.toThrow(/row-level security/);
  });

  it("ligado, guarda; o diário e a reflexão do mesmo dia convivem", async () => {
    await h.as(BIA, "update profiles set devotional = true where id = $1", [BIA]);
    const day = await shift(0);
    await write(BIA, day, "devotional", "Confiar mais.");
    await write(BIA, day, "diary", "Dia bom.");
    expect(await rows(BIA, "select kind from journal_entries order by kind")).toEqual([{ kind: "devotional" }, { kind: "diary" }]);
  });

  it("desligar o devocional não apaga o que já foi escrito, mas impede de mudar", async () => {
    await h.as(BIA, "update profiles set devotional = false where id = $1", [BIA]);
    expect(await rows(BIA, "select count(*)::int as n from journal_entries where kind = 'devotional'")).toEqual([{ n: 1 }]);
    await expect(rows(BIA, "update journal_entries set body = 'novo' where kind = 'devotional' returning 1")).rejects.toThrow(/row-level security/);
  });
});

describe("versão dos dados", () => {
  it("cada mudança sobe a versão da pessoa", async () => {
    const version = async () => Number((await rows<{ v: string }>(ANA, "select my_data_version() as v"))[0]!.v);
    const before = await version();
    await write(ANA, await shift(-4), "diary", "Mais um.");
    expect(await version()).toBeGreaterThan(before);
  });
});
