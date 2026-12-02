import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const id = (n: number) => `00000000-0000-0000-0000-0000000001${String(n).padStart(2, "0")}`;
const [ANA, BIA, CAIO, DUDA] = [id(1), id(2), id(3), id(4)];

let h: Awaited<ReturnType<typeof createDatabase>>;
let group: string;
const home: Record<string, string> = {};

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;
const fails = async (user: string, sql: string, params: unknown[] = []) =>
  rows(user, sql, params).then(
    () => undefined,
    (error: Error) => error.message,
  );

async function join(owner: string, space: string, user: string) {
  const code = await value<string>(owner, "select create_invite($1)", [space]);
  await rows(user, "select accept_invite($1)", [code]);
}
async function habit(user: string, title: string, data: object = {}) {
  const item = randomUUID();
  await rows(user, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'habit','private',$4,$5)",
    [item, home[user], user, title, JSON.stringify(data)]);
  return item;
}
const mark = (user: string, item: string, day: string, amount = 1) =>
  rows(user, "insert into habit_checks (item_id, day, user_id, amount) values ($1,$2,$3,$4)", [item, day, user, amount]);
const exercise = JSON.stringify([
  { id: randomUUID(), exercise: "supino", name: "Supino secreto", muscle: "chest", rest_s: 60,
    sets: [{ reps: 8, load_g: 80000 }, { reps: 8, load_g: 82500 }, { reps: 6, load_g: 85000 }] },
]);
const train = (user: string, at: string, seconds = 3000) =>
  rows(user, "insert into workout_logs (id, owner_id, name, started_at, finished_at, seconds, exercises) values ($1,$2,'Ficha particular',$3,$3,$4,$5)",
    [randomUUID(), user, at, seconds, exercise]);
const feed = async (user: string, space = group) =>
  (await value<{ today: string; members: Array<Record<string, any>> }>(user, "select group_feed($1)", [space]));
const person = (f: Awaited<ReturnType<typeof feed>>, name: string) => f.members.find((m) => m.name === name)!;
const today = async () => (await admin<{ d: string }>("select (now() at time zone 'America/Sao_Paulo')::date::text as d"))[0]!.d;

beforeAll(async () => {
  h = await createDatabase();
  for (const [uid, name] of [[ANA, "Ana"], [BIA, "Bia"], [CAIO, "Caio"], [DUDA, "Duda"]] as const) {
    await h.createUser(uid, name);
    home[uid] = await value<string>(uid, "select id from spaces where kind = 'personal'");
  }
  group = await value<string>(ANA, "select create_group('  Corrida da turma  ')");
});

describe("criar e entrar", () => {
  it("quem cria é o Dono, o nome é aparado e o limite é 20", async () => {
    const s = (await admin<{ name: string; owner_id: string; settings: { max_members: number } }>(
      "select name, owner_id, settings from spaces where id = $1", [group]))[0]!;
    expect(s).toMatchObject({ name: "Corrida da turma", owner_id: ANA, settings: { max_members: 20 } });
    expect(await value(ANA, "select role from space_members where space_id=$1 and user_id=$2", [group, ANA])).toBe("owner");
  });

  it("recusa nome curto, longo e passar de 10 grupos", async () => {
    expect(await fails(ANA, "select create_group('a')")).toMatch(/invalid_group_name/);
    expect(await fails(ANA, "select create_group($1)", ["x".repeat(41)])).toMatch(/invalid_group_name/);
    for (let n = 2; n <= 10; n++) await rows(ANA, "select create_group($1)", [`Grupo ${n}`]);
    expect(await fails(ANA, "select create_group('Mais um')")).toMatch(/too_many_groups/);
    // Os extras não atrapalham o resto do arquivo.
    await admin("delete from spaces where kind = 'group' and name like 'Grupo %'");
  });

  it("só o Dono convida; o convite entra como membro e nada nasce compartilhado", async () => {
    await join(ANA, group, BIA);
    expect(await fails(BIA, "select create_invite($1)", [group])).toMatch(/cannot_invite/);
    expect(await fails(CAIO, "select create_invite($1)", [group])).toMatch(/cannot_invite/);
    expect(await fails(ANA, "select create_invite($1, 'guardian')", [group])).toMatch(/cannot_invite/);
    expect(await value(BIA, "select count(*)::int from space_members where space_id=$1 and left_at is null", [group])).toBe(2);
    expect(await value(BIA, "select count(*)::int from space_shares where space_id=$1", [group])).toBe(0);
    expect(await value(BIA, "select count(*)::int from group_habits")).toBe(0);
  });

  it("o convite vale uma vez, pode ser cancelado e o antigo cai ao gerar outro", async () => {
    const code = await value<string>(ANA, "select create_invite($1)", [group]);
    await rows(CAIO, "select accept_invite($1)", [code]);
    expect(await fails(DUDA, "select accept_invite($1)", [code])).toMatch(/invite_unavailable/);
    expect(await fails(CAIO, "select accept_invite($1)", [code])).toMatch(/invite_unavailable|already_member/);
    const first = await value<string>(ANA, "select create_invite($1)", [group]);
    const second = await value<string>(ANA, "select create_invite($1)", [group]);
    expect(await fails(DUDA, "select accept_invite($1)", [first])).toMatch(/invite_unavailable/);
    await rows(ANA, "update invites set revoked_at = now() where code = $1", [second]);
    expect(await fails(DUDA, "select accept_invite($1)", [second])).toMatch(/invite_unavailable/);
  });

  it("a pessoa pode estar em vários grupos e em Casal e Família ao mesmo tempo", async () => {
    const other = await value<string>(BIA, "select create_group('Leitura')");
    await join(BIA, other, ANA);
    await rows(ANA, "select create_family_space()");
    expect(await value(ANA, "select count(*)::int from spaces where kind in ('group','family')")).toBe(3);
  });

  it("fecha em 20 pessoas", async () => {
    const full = await value<string>(DUDA, "select create_group('Lotado')");
    for (let n = 10; n < 29; n++) {
      const uid = id(n);
      await h.createUser(uid, `Pessoa${n}`);
      await join(DUDA, full, uid);
    }
    expect(await value(DUDA, "select count(*)::int from space_members where space_id=$1 and left_at is null", [full])).toBe(20);
    expect(await fails(DUDA, "select create_invite($1)", [full])).toMatch(/space_full/);
    await h.createUser(id(40), "Excedente");
    // Um convite gerado antes de lotar também falha no aceite.
    await admin("update space_members set left_at = now() where space_id=$1 and user_id=$2", [full, id(10)]);
    const code = await value<string>(DUDA, "select create_invite($1)", [full]);
    await admin("update space_members set left_at = null where space_id=$1 and user_id=$2", [full, id(10)]);
    expect(await fails(id(40), "select accept_invite($1)", [code])).toMatch(/space_full/);
  });
});

describe("o que é compartilhado", () => {
  let run: string;
  let book: string;
  let private1: string;

  beforeAll(async () => {
    run = await habit(BIA, "Correr 3x", { times_per_week: 3 });
    book = await habit(BIA, "Ler 30 livros", { tracker: { target: 30, unit: "livros", start: "2026-01-01", end: "2026-12-31", mode: "each" } });
    private1 = await habit(BIA, "Terapia (privado)");
    const t = await today();
    await mark(BIA, run, t);
    await mark(BIA, book, t, 4);
    await mark(BIA, private1, t);
    await train(BIA, `${t}T15:00:00Z`);
  });

  it("por padrão o grupo não vê nada de ninguém", async () => {
    const f = await feed(ANA);
    expect(f.members.map((m) => m.name).sort()).toEqual(["Ana", "Bia", "Caio"]);
    for (const m of f.members) {
      expect(m.habits).toEqual([]);
      expect(m.workouts).toEqual([]);
      expect(m.workouts_shared).toBe(false);
    }
  });

  it("só entra o hábito que a própria pessoa escolheu, e só os seus", async () => {
    await rows(BIA, "insert into group_habits (space_id, user_id, item_id) values ($1,$2,$3)", [group, BIA, run]);
    await rows(BIA, "insert into group_habits (space_id, user_id, item_id) values ($1,$2,$3)", [group, BIA, book]);
    // Escolher em nome de outra pessoa, hábito alheio, espaço errado e quem não é do grupo: tudo barrado.
    expect(await fails(ANA, "insert into group_habits (space_id, user_id, item_id) values ($1,$2,$3)", [group, ANA, private1])).toBeDefined();
    expect(await fails(ANA, "insert into group_habits (space_id, user_id, item_id) values ($1,$2,$3)", [group, BIA, private1])).toBeDefined();
    expect(await fails(DUDA, "insert into group_habits (space_id, user_id, item_id) values ($1,$2,$3)", [group, DUDA, run])).toBeDefined();
    expect(await fails(BIA, "insert into group_habits (space_id, user_id, item_id) values ($1,$2,$3)", [home[BIA], BIA, private1])).toBeDefined();
    const f = await feed(CAIO);
    const bia = person(f, "Bia");
    expect(bia.habits.map((x: any) => x.title)).toEqual(["Correr 3x", "Ler 30 livros"]);
    expect(JSON.stringify(f)).not.toContain("Terapia");
    expect(bia.habits[0].days).toEqual([f.today]);
    expect(bia.habits[0].times_per_week).toBe(3);
    expect(bia.habits[1].done).toBe(4);
    expect(bia.habits[1].tracker).toMatchObject({ target: 30, unit: "livros" });
  });

  it("cada pessoa só enxerga a própria lista de escolhas", async () => {
    expect(await value(ANA, "select count(*)::int from group_habits")).toBe(0);
    expect(await value(BIA, "select count(*)::int from group_habits")).toBe(2);
  });

  it("treino: só aparece quando a pessoa liga, e só dia, tempo e séries", async () => {
    expect(person(await feed(ANA), "Bia").workouts).toEqual([]);
    await rows(BIA, "insert into space_shares (space_id, user_id, key, enabled) values ($1,$2,'workouts',true)", [group, BIA]);
    const f = await feed(ANA);
    const w = person(f, "Bia").workouts;
    expect(w).toEqual([{ day: f.today, seconds: 3000, sets: 3 }]);
    const text = JSON.stringify(f);
    for (const secret of ["Supino", "secreto", "Ficha particular", "load_g", "80000", "reps", "muscle", "chest"]) {
      expect(text, secret).not.toContain(secret);
    }
    // Quem não ligou continua sem aparecer, mesmo treinando.
    await train(ANA, `${f.today}T12:00:00Z`);
    expect(person(await feed(BIA), "Ana").workouts).toEqual([]);
  });

  it("o Dono não ganha acesso extra: sem escolha, nada", async () => {
    await train(CAIO, "2026-01-05T12:00:00Z");
    const f = await feed(ANA);
    expect(person(f, "Caio").workouts).toEqual([]);
    expect(person(f, "Caio").habits).toEqual([]);
  });

  it("hábito apagado some do grupo", async () => {
    await rows(BIA, "update items set deleted_at = now() where id = $1", [book]);
    expect(person(await feed(ANA), "Bia").habits.map((x: any) => x.title)).toEqual(["Correr 3x"]);
    await rows(BIA, "update items set deleted_at = null where id = $1", [book]);
  });

  it("os dados de fora do grupo continuam fechados", async () => {
    // Só o resumo: o treino, as marcas e o hábito privado seguem sob a RLS de sempre.
    expect(await value(ANA, "select count(*)::int from workout_logs")).toBe(1); // o dela
    expect(await value(ANA, "select count(*)::int from habit_checks")).toBe(0);
    expect(await value(ANA, "select count(*)::int from items where title like 'Terapia%'")).toBe(0);
  });

  it("quem não é do grupo, e quem saiu, não lê o resumo", async () => {
    expect(await fails(DUDA, "select group_feed($1)", [group])).toMatch(/not_a_member/);
    expect(await fails(ANA, "select group_feed($1)", [home[ANA]])).toMatch(/not_a_member/);
    expect(await fails(null as unknown as string, "select group_feed($1)", [group])).toBeDefined();
  });
});

describe("sair, remover e apagar", () => {
  it("sair leva as escolhas embora e voltar começa do zero", async () => {
    await rows(BIA, "select leave_group($1)", [group]);
    expect(await fails(BIA, "select group_feed($1)", [group])).toMatch(/not_a_member/);
    expect(await value(BIA, "select count(*)::int from group_habits")).toBe(0);
    expect(await value(BIA, "select count(*)::int from space_shares where key='workouts' and space_id=$1", [group])).toBe(0);
    await join(ANA, group, BIA);
    const f = await feed(BIA);
    expect(person(f, "Bia").habits).toEqual([]);
    expect(person(f, "Bia").workouts_shared).toBe(false);
  });

  it("só o Dono remove e não a si mesmo", async () => {
    const caio = await value<string>(ANA, "select id from space_members where space_id=$1 and user_id=$2", [group, CAIO]);
    const ana = await value<string>(ANA, "select id from space_members where space_id=$1 and user_id=$2", [group, ANA]);
    expect(await fails(BIA, "select remove_group_member($1)", [caio])).toMatch(/cannot_remove/);
    expect(await fails(ANA, "select remove_group_member($1)", [ana])).toMatch(/cannot_remove/);
    await rows(ANA, "select remove_group_member($1)", [caio]);
    expect(await fails(CAIO, "select group_feed($1)", [group])).toMatch(/not_a_member/);
    expect(await value(ANA, "select count(*)::int from space_members where space_id=$1 and left_at is null", [group])).toBe(2);
  });

  it("renomear e apagar são do Dono", async () => {
    expect(await fails(BIA, "select rename_group($1, 'Hackeado')", [group])).toMatch(/owner_only/);
    await rows(ANA, "select rename_group($1, 'Corrida 2027')", [group]);
    expect(await value(BIA, "select name from spaces where id=$1", [group])).toBe("Corrida 2027");
    expect(await fails(BIA, "select delete_group($1)", [group])).toMatch(/owner_only/);
  });

  it("o Dono que sai passa o grupo para quem está há mais tempo; o último apaga", async () => {
    await rows(ANA, "select leave_group($1)", [group]);
    expect(await value(BIA, "select owner_id from spaces where id=$1", [group])).toBe(BIA);
    expect(await value(BIA, "select role from space_members where space_id=$1 and user_id=$2", [group, BIA])).toBe("owner");
    await rows(BIA, "select leave_group($1)", [group]);
    expect(await admin("select 1 from spaces where id=$1", [group])).toHaveLength(0);
  });

  it("apagar o grupo leva escolhas e convites; excluir a conta também sai dos grupos", async () => {
    const g = await value<string>(CAIO, "select create_group('Efêmero')");
    await join(CAIO, g, DUDA);
    const hb = await habit(DUDA, "Alongar");
    await rows(DUDA, "insert into group_habits (space_id, user_id, item_id) values ($1,$2,$3)", [g, DUDA, hb]);
    await rows(DUDA, "select delete_my_account()");
    expect(await value(CAIO, "select count(*)::int from space_members where space_id=$1 and left_at is null and user_id is not null", [g])).toBe(1);
    expect(await admin("select 1 from group_habits where space_id=$1", [g])).toHaveLength(0);
    await rows(CAIO, "select delete_group($1)", [g]);
    expect(await admin("select 1 from spaces where id=$1", [g])).toHaveLength(0);
  });

  it("o espaço Pessoal e o de Casal não aceitam as funções de grupo", async () => {
    expect(await fails(ANA, "select rename_group($1, 'Outro')", [home[ANA]])).toMatch(/owner_only/);
    expect(await fails(ANA, "select leave_group($1)", [home[ANA]])).toMatch(/not_a_member/);
    expect(await fails(ANA, "select delete_group($1)", [home[ANA]])).toMatch(/owner_only/);
  });
});
