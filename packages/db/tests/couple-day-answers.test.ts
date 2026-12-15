import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const CAIO = "00000000-0000-0000-0000-00000000000c";

let h: Awaited<ReturnType<typeof createDatabase>>;
let couple: string;
let other: string;

const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const shift = (n: number) => value<string>(ANA, "select ((now() at time zone 'America/Sao_Paulo')::date + $1::int)::text", [n]);
const answer = (user: string, day: string, text: string | null, space = couple) =>
  h.as(user, "select set_couple_answer($1, $2::date, $3)", [space, day, text]);
const seen = (user: string, day?: string) =>
  rows<{ user_id: string; answer: string }>(user, `select user_id, answer from couple_day_answers ${day ? "where day = $1::date" : ""} order by user_id`, day ? [day] : []);

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"], [CAIO, "Caio"]] as const) await h.createUser(id, name);
  couple = await value<string>(ANA, "select create_couple_space()");
  const code = await value<string>(ANA, "select create_invite($1)", [couple]);
  await h.as(BIA, "select accept_invite($1)", [code]);
  other = await value<string>(CAIO, "select create_couple_space()");
});

beforeEach(async () => {
  await admin("delete from couple_day_answers");
});

describe("respostas do Dia do casal: quem vê o quê (RN-213)", () => {
  it("cada um vê a própria resposta", async () => {
    const day = await shift(0);
    await answer(ANA, day, "Foi a nossa caminhada.");
    expect(await seen(ANA, day)).toEqual([{ user_id: ANA, answer: "Foi a nossa caminhada." }]);
  });

  it("a resposta do outro só aparece depois que você escreve a sua", async () => {
    const day = await shift(0);
    await answer(ANA, day, "Resposta da Ana");
    expect(await seen(BIA, day)).toEqual([]); // Bia ainda não respondeu: não vê a da Ana
    await answer(BIA, day, "Resposta da Bia");
    expect(await seen(BIA, day)).toEqual([
      { user_id: ANA, answer: "Resposta da Ana" },
      { user_id: BIA, answer: "Resposta da Bia" },
    ]);
    expect(await seen(ANA, day)).toHaveLength(2);
  });

  it("responder outro dia não revela a resposta de hoje", async () => {
    const [today, yesterday] = [await shift(0), await shift(-1)];
    await answer(ANA, today, "Hoje da Ana");
    await answer(BIA, yesterday, "Ontem da Bia");
    expect(await seen(BIA, today)).toEqual([]);
    expect(await seen(BIA, yesterday)).toEqual([{ user_id: BIA, answer: "Ontem da Bia" }]);
  });

  it("apagar a sua volta a esconder a do outro", async () => {
    const day = await shift(0);
    await answer(ANA, day, "A");
    await answer(BIA, day, "B");
    expect(await seen(BIA, day)).toHaveLength(2);
    await answer(BIA, day, null);
    expect(await seen(BIA, day)).toEqual([]);
    expect(await seen(ANA, day)).toEqual([{ user_id: ANA, answer: "A" }]);
  });

  it("quem é de fora e quem não tem sessão não veem nada", async () => {
    const day = await shift(0);
    await answer(ANA, day, "A");
    await answer(BIA, day, "B");
    expect(await seen(CAIO)).toEqual([]);
    await expect(rows(null, "select * from couple_day_answers")).rejects.toThrow(/permission denied/);
  });

  it("não dá para gravar direto na tabela: só pela função", async () => {
    await expect(h.as(ANA, "insert into couple_day_answers (space_id, user_id, day, answer) values ($1,$2,current_date,'x')", [couple, ANA])).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "delete from couple_day_answers")).rejects.toThrow(/permission denied/);
  });
});

describe("gravar a resposta", () => {
  it("troca a resposta do mesmo dia, sem duplicar, e reenviar dá o mesmo resultado", async () => {
    const day = await shift(0);
    await answer(ANA, day, "primeira");
    await answer(ANA, day, "segunda");
    await answer(ANA, day, "segunda");
    expect(await admin("select answer from couple_day_answers where user_id = $1", [ANA])).toEqual([{ answer: "segunda" }]);
  });

  it("espaços em volta saem, e vazio apaga", async () => {
    const day = await shift(0);
    await answer(ANA, day, "   com espaços   ");
    expect(await admin("select answer from couple_day_answers")).toEqual([{ answer: "com espaços" }]);
    await answer(ANA, day, "   ");
    expect(await admin("select 1 from couple_day_answers")).toEqual([]);
  });

  it("aceita 500 letras e recusa 501", async () => {
    const day = await shift(0);
    await expect(answer(ANA, day, "x".repeat(500))).resolves.toBeTruthy();
    await expect(answer(ANA, day, "x".repeat(501))).rejects.toThrow(/check constraint/);
  });

  it("só de hoje até 7 dias atrás; nunca um dia que não veio", async () => {
    await expect(answer(ANA, await shift(1), "x")).rejects.toThrow(/invalid_day/);
    await expect(answer(ANA, await shift(-8), "x")).rejects.toThrow(/invalid_day/);
    await expect(answer(ANA, await shift(-7), "x")).resolves.toBeTruthy();
  });

  it("só no próprio Casal: nem em nome de outro espaço, nem quem é de fora", async () => {
    const day = await shift(0);
    await expect(answer(ANA, day, "x", other)).rejects.toThrow(/not_member/);
    await expect(answer(CAIO, day, "x", couple)).rejects.toThrow(/not_member/);
  });

  it("sem sessão, nada", async () => {
    await expect(h.as(null, "select set_couple_answer($1, current_date, 'x')", [couple])).rejects.toThrow(/permission denied/);
  });

  it("cada resposta sobe a versão dos dois do casal, e não a de fora", async () => {
    const version = async (user: string) => Number(await value<string>(user, "select my_data_version()"));
    const [ana, bia, caio] = [await version(ANA), await version(BIA), await version(CAIO)];
    await answer(BIA, await shift(-2), "oi");
    expect(await version(ANA)).toBeGreaterThan(ana);
    expect(await version(BIA)).toBeGreaterThan(bia);
    expect(await version(CAIO)).toBe(caio);
  });
});

describe("quem sai do Casal leva as respostas (RN-213)", () => {
  it("sair apaga as respostas de quem saiu; as de quem fica continuam", async () => {
    // Um Casal próprio para este caso, para não mexer no principal.
    const DANI = "00000000-0000-0000-0000-00000000000d";
    const EDU = "00000000-0000-0000-0000-00000000000e";
    await h.createUser(DANI, "Dani");
    await h.createUser(EDU, "Edu");
    const space = await value<string>(DANI, "select create_couple_space()");
    await h.as(EDU, "select accept_invite($1)", [await value<string>(DANI, "select create_invite($1)", [space])]);
    const day = await shift(0);
    await answer(DANI, day, "da Dani", space);
    await answer(EDU, day, "do Edu", space);
    await h.as(EDU, "select leave_couple($1)", [space]);
    expect(await admin("select user_id from couple_day_answers where space_id = $1", [space])).toEqual([{ user_id: DANI }]);
  });

  it("excluir a conta apaga as respostas", async () => {
    const FABI = "00000000-0000-0000-0000-00000000000f";
    await h.createUser(FABI, "Fabi");
    const space = await value<string>(FABI, "select create_couple_space()");
    await answer(FABI, await shift(0), "minha", space);
    await h.as(FABI, "select delete_my_account()");
    expect(await admin("select 1 from couple_day_answers where user_id = $1", [FABI])).toEqual([]);
  });
});
