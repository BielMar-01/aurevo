import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});

describe("devocional: liga e desliga", () => {
  it("nasce desligado", async () => {
    expect(await rows(ANA, "select devotional from profiles where id = $1", [ANA])).toEqual([{ devotional: false }]);
  });

  it("cada pessoa liga e desliga o seu, sem mexer no de outra", async () => {
    expect(await rows(ANA, "update profiles set devotional = true where id = $1 returning devotional", [ANA])).toEqual([{ devotional: true }]);
    expect(await rows(ANA, "update profiles set devotional = true where id = $1 returning id", [BIA])).toEqual([]);
    expect(await rows(BIA, "select devotional from profiles where id = $1", [BIA])).toEqual([{ devotional: false }]);
    expect(await rows(ANA, "update profiles set devotional = false where id = $1 returning devotional", [ANA])).toEqual([{ devotional: false }]);
  });

  it("sem sessão, nada", async () => {
    await expect(rows(null, "update profiles set devotional = true")).rejects.toThrow(/permission denied/);
  });
});

describe("devocional: dias feitos", () => {
  const today = async () => (await rows<{ d: string }>(ANA, "select (now() at time zone 'America/Sao_Paulo')::date::text as d"))[0]!.d;
  const mark = (user: string, day: string) =>
    h.as(user, "insert into devotional_days (user_id, day) values ($1, $2::date)", [user, day]);
  const shift = async (n: number) =>
    (await rows<{ d: string }>(ANA, "select ((now() at time zone 'America/Sao_Paulo')::date + $1::int)::text as d", [n]))[0]!.d;

  it("com o devocional desligado, não dá para marcar", async () => {
    await expect(mark(BIA, await today())).rejects.toThrow(/row-level security/);
  });

  it("ligado, marca hoje; marcar de novo é conflito, e desmarcar libera", async () => {
    await h.as(ANA, "update profiles set devotional = true where id = $1", [ANA]);
    const day = await today();
    await mark(ANA, day);
    await expect(mark(ANA, day)).rejects.toThrow(/duplicate key/);
    expect(await rows(ANA, "delete from devotional_days where user_id = $1 and day = $2::date returning day", [ANA, day])).toHaveLength(1);
    await expect(mark(ANA, day)).resolves.toBeTruthy();
  });

  it("recusa dia que ainda não veio e dia com mais de 30 dias", async () => {
    await expect(mark(ANA, await shift(1))).rejects.toThrow(/row-level security/);
    await expect(mark(ANA, await shift(-31))).rejects.toThrow(/row-level security/);
    await expect(mark(ANA, await shift(-30))).resolves.toBeTruthy();
  });

  it("os dias são só de quem marcou", async () => {
    await h.as(BIA, "update profiles set devotional = true where id = $1", [BIA]);
    expect(await rows(BIA, "select day from devotional_days")).toEqual([]);
    await expect(mark(BIA, await today())).resolves.toBeTruthy();
    // Em nome de outra pessoa, não.
    await expect(mark(ANA, await today()).catch(() => undefined)).resolves.toBeUndefined();
    await expect(h.as(ANA, "insert into devotional_days (user_id, day) values ($1, (now() at time zone 'America/Sao_Paulo')::date - 2)", [BIA])).rejects.toThrow(/row-level security/);
    expect(await rows(ANA, "delete from devotional_days where user_id = $1 returning day", [BIA])).toEqual([]);
  });

  it("desligar não apaga os dias: eles voltam quando ligar de novo", async () => {
    await h.as(ANA, "update profiles set devotional = false where id = $1", [ANA]);
    expect((await rows(ANA, "select day from devotional_days")).length).toBeGreaterThan(0);
    await h.as(ANA, "update profiles set devotional = true where id = $1", [ANA]);
  });

  it("cada marcação sobe a versão dos dados de quem marcou", async () => {
    const version = async () =>
      Number((await rows<{ v: string }>(ANA, "select my_data_version() as v"))[0]!.v);
    const before = await version();
    await h.as(ANA, "delete from devotional_days where user_id = $1 and day = $2::date", [ANA, await shift(-30)]);
    expect(await version()).toBeGreaterThan(before);
  });

  it("sem sessão, nada", async () => {
    await expect(rows(null, "select * from devotional_days")).rejects.toThrow(/permission denied/);
  });
});
