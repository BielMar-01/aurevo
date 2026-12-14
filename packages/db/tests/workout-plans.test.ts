import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { CATALOG, MODALITIES, MUSCLES } from "../../core/src/workout";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const CAIO = "00000000-0000-0000-0000-00000000000c";

let h: Awaited<ReturnType<typeof createDatabase>>;
let couple: string;
const home: Record<string, string> = {};

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;

const entry = (more: Record<string, unknown> = {}) => ({
  id: randomUUID(), exercise: "supino-reto", name: "Supino reto com barra", muscle: "chest",
  sets: 4, reps: 10, load_g: 22500, rest_s: 90, ...more,
});
async function createPlan(user: string, space = home[user]!, entries: unknown[] = [entry()]) {
  const id = randomUUID();
  await h.as(user, "insert into workout_plans (id, space_id, owner_id, name, entries) values ($1,$2,$3,'Treino A',$4)",
    [id, space, user, JSON.stringify(entries)]);
  return id;
}
const seenBy = async (user: string, id: string) =>
  (await rows(user, "select id from workout_plans where id=$1", [id])).length === 1;
const spaceOf = async (id: string) =>
  (await admin<{ space_id: string }>("select space_id from workout_plans where id=$1", [id]))[0]?.space_id;
const rename = (user: string, id: string, name = "Outro") =>
  rows(user, "update workout_plans set name=$2 where id=$1 returning version", [id, name]);
const joinCouple = async () => {
  couple = await value<string>(ANA, "select create_couple_space()");
  const code = await value<string>(ANA, "select create_invite($1)", [couple]);
  await h.as(BIA, "select accept_invite($1)", [code]);
};

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"], [CAIO, "Caio"]] as const) {
    await h.createUser(id, name);
    home[id] = await value<string>(id, "select id from spaces where kind = 'personal'");
  }
  await joinCouple();
});

describe("quem vê e quem muda uma ficha", () => {
  it("nasce só de quem criou", async () => {
    const id = await createPlan(ANA);
    expect(await seenBy(ANA, id)).toBe(true);
    expect(await seenBy(BIA, id)).toBe(false);
    await expect(h.as(null, "select * from workout_plans")).rejects.toThrow(/permission denied/);
  });

  it("compartilhada, a outra pessoa vê mas não muda, não apaga e não toma para si", async () => {
    const id = await createPlan(ANA, couple);
    expect(await seenBy(BIA, id)).toBe(true);
    expect(await seenBy(CAIO, id)).toBe(false);
    expect(await rename(BIA, id)).toEqual([]);
    expect(await rows(BIA, "delete from workout_plans where id=$1 returning id", [id])).toEqual([]);
    expect(await rows(BIA, "update workout_plans set space_id=$2 where id=$1 returning id", [id, home[BIA]])).toEqual([]);
    await expect(h.as(ANA, "update workout_plans set owner_id=$2 where id=$1", [id, BIA])).rejects.toThrow(/permission denied/);
    expect(await spaceOf(id)).toBe(couple);
  });

  it("ninguém cria em nome de outra pessoa nem num espaço em que não está", async () => {
    await expect(createPlan(CAIO, couple)).rejects.toThrow(/row-level security/);
    await expect(createPlan(CAIO, home[ANA])).rejects.toThrow(/row-level security/);
    await expect(h.as(BIA, "insert into workout_plans (space_id, owner_id, name) values ($1,$2,'X')", [couple, ANA])).rejects.toThrow(/row-level security/);
    const id = await createPlan(CAIO);
    await expect(h.as(CAIO, "update workout_plans set space_id=$2 where id=$1", [id, couple])).rejects.toThrow(/row-level security/);
  });

  it("a versão sobe a cada gravação e não pode ser escolhida", async () => {
    const id = await createPlan(ANA);
    expect(await rename(ANA, id)).toEqual([{ version: 2 }]);
    await expect(h.as(ANA, "update workout_plans set version=99 where id=$1", [id])).rejects.toThrow(/permission denied/);
    expect(await rows(ANA, "update workout_plans set name='Velha' where id=$1 and version=1 returning id", [id])).toEqual([]);
  });
});

describe("o que cabe numa ficha", () => {
  const saves = async (entries: unknown) => {
    try {
      await h.as(ANA, "insert into workout_plans (space_id, owner_id, name, entries) values ($1,$2,'T',$3)",
        [home[ANA], ANA, JSON.stringify(entries)]);
      return true;
    } catch (error) {
      expect(String(error)).toMatch(/check constraint/);
      return false;
    }
  };

  it("aceita ficha vazia, por repetições ou por tempo, sem carga", async () => {
    expect(await saves([])).toBe(true);
    expect(await saves([entry({ reps: undefined, seconds: 45, load_g: undefined, rest_s: 0 })])).toBe(true);
    expect(await saves(Array.from({ length: 40 }, () => entry()))).toBe(true);
  });

  it("recusa o que foge das regras", async () => {
    const one = entry();
    const bad: unknown[] = [
      {}, "x", [1], [[]],
      Array.from({ length: 41 }, () => entry()),
      [one, one],
      [entry({ id: "1" })],
      [entry({ name: "  " })],
      [entry({ name: "x".repeat(61) })],
      [entry({ exercise: 5 })],
      [entry({ muscle: "pescoco" })],
      [entry({ sets: 0 })],
      [entry({ sets: "4" })],
      [entry({ sets: 2.5 })],
      [entry({ seconds: 30 })],
      [entry({ reps: undefined })],
      [entry({ reps: 1000 })],
      [entry({ load_g: -1 })],
      [entry({ rest_s: 901 })],
      [entry({ rest_s: undefined })],
      [entry({ outra: true })],
    ];
    for (const entries of bad) expect(await saves(entries), JSON.stringify(entries)?.slice(0, 120)).toBe(false);
  });

  it("os músculos e as modalidades do banco são os mesmos do app", async () => {
    for (const muscle of Object.keys(MUSCLES)) {
      expect(await saves([entry({ muscle })])).toBe(true);
      for (const modality of Object.keys(MODALITIES)) {
        await h.as(ANA, "insert into custom_exercises (owner_id, name, muscle, modality) values ($1,'Meu',$2,$3)", [ANA, muscle, modality]);
      }
    }
    for (const exercise of CATALOG) expect(exercise.id.length).toBeLessThanOrEqual(60);
  });
});

describe("exercícios próprios", () => {
  it("são só de quem criou, mesmo no Casal", async () => {
    const id = randomUUID();
    await h.as(ANA, "insert into custom_exercises (id, owner_id, name, muscle, modality) values ($1,$2,'Remada no TRX','back','bodyweight')", [id, ANA]);
    expect(await rows(BIA, "select id from custom_exercises where id=$1", [id])).toEqual([]);
    expect(await rows(BIA, "delete from custom_exercises where id=$1 returning id", [id])).toEqual([]);
    await expect(h.as(BIA, "insert into custom_exercises (owner_id, name, muscle, modality) values ($1,'X','back','gym')", [ANA])).rejects.toThrow(/row-level security/);
    await expect(h.as(ANA, "insert into custom_exercises (owner_id, name, muscle, modality) values ($1,'X','nuca','gym')", [ANA])).rejects.toThrow(/check constraint/);
    expect(await rows(ANA, "delete from custom_exercises where id=$1 returning id", [id])).toHaveLength(1);
  });

  it("o como fazer do exercício próprio é só de quem criou e tem limite", async () => {
    const id = randomUUID();
    await h.as(ANA, "insert into custom_exercises (id, owner_id, name, muscle, modality, description) values ($1,$2,'TRX','back','bodyweight','Puxe o corpo.')", [id, ANA]);
    expect(await rows(ANA, "select description from custom_exercises where id=$1", [id])).toEqual([{ description: "Puxe o corpo." }]);
    expect(await rows(BIA, "select description from custom_exercises where id=$1", [id])).toEqual([]);
    expect(await rows(BIA, "update custom_exercises set description='x' where id=$1 returning id", [id])).toEqual([]);
    expect(await rows(ANA, "update custom_exercises set description=$2 where id=$1 returning id", [id, "x".repeat(1000)])).toHaveLength(1);
    await expect(h.as(ANA, "update custom_exercises set description=$2 where id=$1", [id, "x".repeat(1001)])).rejects.toThrow(/check constraint/);
    expect(await rows(ANA, "update custom_exercises set description=null where id=$1 returning id", [id])).toHaveLength(1);
  });
});

describe("sair, acabar o espaço e excluir a conta", () => {
  it("quem sai do Casal leva as próprias fichas de volta", async () => {
    const mine = await createPlan(BIA, couple);
    const theirs = await createPlan(ANA, couple);
    await h.as(BIA, "select leave_couple($1)", [couple]);
    expect(await spaceOf(mine)).toBe(home[BIA]);
    expect(await spaceOf(theirs)).toBe(couple);
    expect(await seenBy(BIA, theirs)).toBe(false);
    expect(await seenBy(ANA, mine)).toBe(false);
  });

  it("se o espaço acaba, a ficha de quem ficou por último não se perde", async () => {
    const id = await createPlan(ANA, couple);
    await h.as(ANA, "select leave_couple($1)", [couple]);
    expect((await admin("select 1 from spaces where id=$1", [couple])).length).toBe(0);
    expect(await spaceOf(id)).toBe(home[ANA]);
  });

  it("um espaço vazio descartado ao aceitar um convite não leva a ficha junto", async () => {
    const empty = await value<string>(BIA, "select create_couple_space()");
    const id = await createPlan(BIA, empty);
    couple = await value<string>(ANA, "select create_couple_space()");
    const code = await value<string>(ANA, "select create_invite($1)", [couple]);
    await h.as(BIA, "select accept_invite($1)", [code]);
    expect(await spaceOf(id)).toBe(home[BIA]);
  });

  it("excluir a conta apaga as fichas e os exercícios da pessoa, e só eles", async () => {
    const mine = await createPlan(BIA, couple);
    const theirs = await createPlan(ANA, couple);
    await h.as(BIA, "insert into custom_exercises (owner_id, name, muscle, modality) values ($1,'Meu','back','gym')", [BIA]);
    await h.as(BIA, "select delete_my_account()");
    expect(await spaceOf(mine)).toBeUndefined();
    expect(await spaceOf(theirs)).toBe(couple);
    expect(await admin("select 1 from custom_exercises where owner_id=$1", [BIA])).toEqual([]);
    expect(await admin("select 1 from workout_plans where owner_id=$1", [BIA])).toEqual([]);
  });

  it("o atalho de Treinos pode ser escondido de Hoje", async () => {
    await h.as(ANA, "update profiles set hidden_today=$2 where id=$1", [ANA, ["workouts"]]);
    expect(await value(ANA, "select hidden_today from profiles where id=$1", [ANA])).toEqual(["workouts"]);
  });
});
