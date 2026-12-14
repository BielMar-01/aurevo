import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const CAIO = "00000000-0000-0000-0000-00000000000c";

let h: Awaited<ReturnType<typeof createDatabase>>;
let couple: string;
let other: string;

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const shift = async (n: number) =>
  value<string>(ANA, "select ((now() at time zone 'America/Sao_Paulo')::date + $1::int)::text", [n]);
const mark = (user: string, space: string, day: string, part = "task") =>
  h.as(user, "insert into couple_day_marks (space_id, user_id, day, part) values ($1,$2,$3::date,$4)", [space, user, day, part]);

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"], [CAIO, "Caio"]] as const) await h.createUser(id, name);
  couple = await value<string>(ANA, "select create_couple_space()");
  const code = await value<string>(ANA, "select create_invite($1)", [couple]);
  await h.as(BIA, "select accept_invite($1)", [code]);
  // Caio tem o próprio Casal, com mais ninguém.
  other = await value<string>(CAIO, "select create_couple_space()");
});

describe("dia do casal: marcações", () => {
  it("cada um marca o seu, e o outro do casal vê", async () => {
    const day = await shift(0);
    await mark(ANA, couple, day, "phrase");
    await mark(BIA, couple, day, "phrase");
    await mark(ANA, couple, day, "task");
    expect(await rows(BIA, "select user_id, part from couple_day_marks order by user_id, part")).toEqual([
      { user_id: ANA, part: "phrase" },
      { user_id: ANA, part: "task" },
      { user_id: BIA, part: "phrase" },
    ]);
  });

  it("marcar duas vezes é conflito (a fila reenviando não duplica)", async () => {
    await expect(mark(ANA, couple, await shift(0), "phrase")).rejects.toThrow(/duplicate key/);
  });

  it("não marca em nome do outro, nem em espaço que não é o seu Casal", async () => {
    const day = await shift(0);
    await expect(h.as(ANA, "insert into couple_day_marks (space_id, user_id, day, part) values ($1,$2,$3::date,'task')", [couple, BIA, day])).rejects.toThrow(/row-level security/);
    await expect(mark(ANA, other, day, "question")).rejects.toThrow(/row-level security/);
    await expect(mark(CAIO, couple, day, "question")).rejects.toThrow(/row-level security/);
  });

  it("quem é de fora não vê as marcações", async () => {
    expect(await rows(CAIO, "select * from couple_day_marks")).toEqual([]);
  });

  it("só desmarca o que é seu", async () => {
    const day = await shift(0);
    expect(await rows(BIA, "delete from couple_day_marks where user_id = $1 returning part", [ANA])).toEqual([]);
    expect(await rows(ANA, "delete from couple_day_marks where user_id = $1 and day = $2::date and part = 'task' returning part", [ANA, day])).toHaveLength(1);
  });

  it("recusa dia que não veio, dia antigo demais e parte desconhecida", async () => {
    await expect(mark(ANA, couple, await shift(1), "question")).rejects.toThrow(/row-level security/);
    await expect(mark(ANA, couple, await shift(-8), "question")).rejects.toThrow(/row-level security/);
    await expect(mark(ANA, couple, await shift(-7), "question")).resolves.toBeTruthy();
    await expect(mark(ANA, couple, await shift(-1), "beijo")).rejects.toThrow(/check constraint/);
  });

  it("cada marcação sobe a versão dos dois do casal, e não a de fora", async () => {
    const version = async (user: string) => Number(await value<string>(user, "select my_data_version()"));
    const [ana, bia, caio] = [await version(ANA), await version(BIA), await version(CAIO)];
    await mark(BIA, couple, await shift(-2), "question");
    expect(await version(ANA)).toBeGreaterThan(ana);
    expect(await version(BIA)).toBeGreaterThan(bia);
    expect(await version(CAIO)).toBe(caio);
  });

  it("sem sessão, nada", async () => {
    await expect(rows(null, "select * from couple_day_marks")).rejects.toThrow(/permission denied/);
  });
});
