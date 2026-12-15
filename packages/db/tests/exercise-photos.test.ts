import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await h.as<Record<string, T>>(user, sql, params)).rows[0] ?? {})[0] as T;
const set = (user: string, exercise: string, path: string) =>
  h.as(user, "select set_exercise_photo($1, $2) as old", [exercise, path]);
const clear = (user: string, exercise: string) => h.as(user, "select clear_exercise_photo($1) as old", [exercise]);
const path = (user: string, exercise: string, file = "1.jpg") => `${user}/${exercise}/${file}`;

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  await h.createUser(BIA, "Bia");
});
beforeEach(async () => {
  await admin("delete from exercise_photos");
});

describe("foto própria do exercício (RN-214)", () => {
  it("guarda a foto de um exercício do catálogo e de um criado pela pessoa", async () => {
    const own = "11111111-2222-4333-8444-555555555555";
    expect((await set(ANA, "supino-reto", path(ANA, "supino-reto"))).rows).toEqual([{ old: null }]);
    expect((await set(ANA, own, path(ANA, own))).rows).toEqual([{ old: null }]);
    expect((await admin("select exercise from exercise_photos order by exercise")).map((r) => r.exercise)).toEqual([own, "supino-reto"]);
  });

  it("uma foto nova troca a anterior e devolve o caminho velho, para o app apagar o arquivo", async () => {
    await set(ANA, "supino-reto", path(ANA, "supino-reto", "1.jpg"));
    expect((await set(ANA, "supino-reto", path(ANA, "supino-reto", "2.jpg"))).rows).toEqual([{ old: path(ANA, "supino-reto", "1.jpg") }]);
    expect(await admin("select path from exercise_photos")).toEqual([{ path: path(ANA, "supino-reto", "2.jpg") }]);
  });

  it("só a pasta da própria pessoa e do próprio exercício", async () => {
    await expect(set(ANA, "supino-reto", path(BIA, "supino-reto"))).rejects.toThrow(/invalid_path/);
    await expect(set(ANA, "supino-reto", path(ANA, "agachamento"))).rejects.toThrow(/invalid_path/);
    await expect(set(ANA, "supino-reto", "qualquer.jpg")).rejects.toThrow(/invalid_path/);
    await expect(set(ANA, "supino-reto", `${ANA}/supino-reto`)).rejects.toThrow(/invalid_path/);
    expect(await admin("select 1 from exercise_photos")).toEqual([]);
  });

  it("recusa chave de exercício inválida", async () => {
    for (const key of ["", "Supino", "a b", "x/y", "-começa", "a".repeat(61)]) {
      await expect(set(ANA, key, path(ANA, key))).rejects.toThrow(/invalid_exercise|check constraint|invalid_path/);
    }
  });

  it("tirar a foto devolve o caminho e apaga a linha; tirar o que não existe devolve nada", async () => {
    await set(ANA, "supino-reto", path(ANA, "supino-reto"));
    expect((await clear(ANA, "supino-reto")).rows).toEqual([{ old: path(ANA, "supino-reto") }]);
    expect(await admin("select 1 from exercise_photos")).toEqual([]);
    expect((await clear(ANA, "supino-reto")).rows).toEqual([{ old: null }]);
  });

  it("no máximo 100 fotos por pessoa, mas trocar uma existente sempre pode", async () => {
    for (let n = 0; n < 100; n++) await set(ANA, `ex-${n}`, path(ANA, `ex-${n}`));
    await expect(set(ANA, "ex-novo", path(ANA, "ex-novo"))).rejects.toThrow(/too_many_photos/);
    await expect(set(ANA, "ex-5", path(ANA, "ex-5", "2.jpg"))).resolves.toBeTruthy();
    // Os 100 de Ana não contam para Bia.
    await expect(set(BIA, "ex-novo", path(BIA, "ex-novo"))).resolves.toBeTruthy();
  });
});

describe("só a própria pessoa", () => {
  it("cada um vê só as suas fotos, e ninguém escreve direto na tabela", async () => {
    await set(ANA, "supino-reto", path(ANA, "supino-reto"));
    await set(BIA, "supino-reto", path(BIA, "supino-reto"));
    expect((await h.as(ANA, "select user_id from exercise_photos")).rows).toEqual([{ user_id: ANA }]);
    expect((await h.as(BIA, "select user_id from exercise_photos")).rows).toEqual([{ user_id: BIA }]);
    await expect(h.as(ANA, "insert into exercise_photos (user_id, exercise, path) values ($1,'x','y')", [ANA])).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "delete from exercise_photos")).rejects.toThrow(/permission denied/);
  });

  it("tirar a foto não mexe na de outra pessoa", async () => {
    await set(ANA, "supino-reto", path(ANA, "supino-reto"));
    await set(BIA, "supino-reto", path(BIA, "supino-reto"));
    await clear(BIA, "supino-reto");
    expect(await admin("select user_id from exercise_photos")).toEqual([{ user_id: ANA }]);
  });

  it("sem sessão, nada", async () => {
    await expect(h.as(null, "select set_exercise_photo('x', 'y')")).rejects.toThrow(/permission denied/);
    await expect(h.as(null, "select clear_exercise_photo('x')")).rejects.toThrow(/permission denied/);
    await expect(h.as(null, "select * from exercise_photos")).rejects.toThrow(/permission denied/);
  });

  it("excluir a conta apaga as linhas", async () => {
    const FABI = "00000000-0000-0000-0000-00000000000f";
    await h.createUser(FABI, "Fabi");
    await set(FABI, "supino-reto", path(FABI, "supino-reto"));
    await h.as(FABI, "select delete_my_account()");
    expect(await admin("select 1 from exercise_photos where user_id = $1", [FABI])).toEqual([]);
  });

  it("guardar ou tirar sobe a versão dos dados só de quem mexeu", async () => {
    const version = async (user: string) => Number(await value<string>(user, "select my_data_version()"));
    const [ana, bia] = [await version(ANA), await version(BIA)];
    await set(ANA, "supino-reto", path(ANA, "supino-reto"));
    const afterSet = await version(ANA);
    expect(afterSet).toBeGreaterThan(ana);
    await clear(ANA, "supino-reto");
    expect(await version(ANA)).toBeGreaterThan(afterSet);
    expect(await version(BIA)).toBe(bia);
  });
});
