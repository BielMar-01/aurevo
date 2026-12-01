import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

let h: Awaited<ReturnType<typeof createDatabase>>;
let couple: string;
const home: Record<string, string> = {};

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;

async function habit(user: string, space = home[user]!, visibility = "private") {
  const id = randomUUID();
  await h.as(user, "insert into items (id, space_id, owner_id, kind, visibility, title) values ($1,$2,$3,'habit',$4,'Treinar')",
    [id, space, user, visibility]);
  return id;
}
const link = (user: string, id: string | null) =>
  rows(user, "update profiles set workout_habit_id=$2 where id=$1 returning id", [user, id]);
const exercise = JSON.stringify([{ id: randomUUID(), exercise: "flexao", name: "Flexão", muscle: "chest", rest_s: 0, sets: [{ reps: 10 }] }]);
const train = (user: string, start = "2026-01-10T15:00:00Z") =>
  h.as(user, "insert into workout_logs (id, owner_id, name, started_at, finished_at, seconds, exercises) values ($1,$2,'T',$3,$3,600,$4)",
    [randomUUID(), user, start, exercise]);
const marks = (id: string) =>
  admin<{ day: string; user_id: string; amount: number }>("select day::text, user_id, amount from habit_checks where item_id=$1 order by day, user_id", [id]);

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"]] as const) {
    await h.createUser(id, name);
    home[id] = await value<string>(id, "select id from spaces where kind = 'personal'");
  }
  couple = await value<string>(ANA, "select create_couple_space()");
  const code = await value<string>(ANA, "select create_invite($1)", [couple]);
  await h.as(BIA, "select accept_invite($1)", [code]);
});

describe("guardar um treino marca o hábito escolhido", () => {
  it("marca o dia do treino, no horário de Brasília, uma vez só", async () => {
    const id = await habit(ANA);
    await link(ANA, id);
    await train(ANA, "2026-01-11T01:30:00Z");
    await train(ANA, "2026-01-10T12:00:00Z");
    expect(await marks(id)).toEqual([{ day: "2026-01-10", user_id: ANA, amount: 1 }]);
  });

  it("não muda a quantidade de um dia já marcado", async () => {
    const id = await habit(ANA);
    await link(ANA, id);
    await h.as(ANA, "select set_habit_amount($1,'2026-01-10',5)", [id]);
    await train(ANA);
    expect((await marks(id)).map((m) => m.amount)).toEqual([5]);
  });

  it("sem hábito escolhido, nada é marcado", async () => {
    const id = await habit(ANA);
    await link(ANA, null);
    await train(ANA);
    expect(await marks(id)).toEqual([]);
  });

  it("num hábito compartilhado, marca só o dia de quem treinou", async () => {
    const id = await habit(ANA, couple, "shared");
    await link(BIA, id);
    await train(BIA);
    expect(await marks(id)).toEqual([{ day: "2026-01-10", user_id: BIA, amount: 1 }]);
  });

  it("não marca o hábito privado de outra pessoa nem o de quem saiu do espaço", async () => {
    const theirs = await habit(ANA);
    await link(BIA, theirs);
    await train(BIA);
    expect(await marks(theirs)).toEqual([]);
    const shared = await habit(ANA, couple, "shared");
    await link(BIA, shared);
    await h.as(BIA, "select leave_couple($1)", [couple]);
    await train(BIA);
    expect(await marks(shared)).toEqual([]);
  });

  it("hábito excluído ou que não é hábito não impede o treino de ser guardado", async () => {
    const gone = await habit(ANA);
    await link(ANA, gone);
    await h.as(ANA, "update items set deleted_at = now() where id=$1", [gone]);
    await expect(train(ANA)).resolves.toBeTruthy();
    expect(await marks(gone)).toEqual([]);
    const task = randomUUID();
    await h.as(ANA, "insert into items (id, space_id, owner_id, kind, title) values ($1,$2,$3,'task','X')", [task, home[ANA], ANA]);
    await link(ANA, task);
    await expect(train(ANA)).resolves.toBeTruthy();
    expect(await marks(task)).toEqual([]);
  });

  it("cada pessoa muda só a própria escolha", async () => {
    const id = await habit(ANA);
    await link(ANA, id);
    expect(await rows(BIA, "update profiles set workout_habit_id=null where id=$1 returning id", [ANA])).toEqual([]);
    expect(await value(ANA, "select workout_habit_id from profiles where id=$1", [ANA])).toBe(id);
  });

  it("apagar o item de vez solta a ligação, e excluir a conta continua funcionando", async () => {
    const id = await habit(ANA);
    await link(ANA, id);
    await admin("delete from items where id=$1", [id]);
    expect(await value(ANA, "select workout_habit_id from profiles where id=$1", [ANA])).toBeNull();
    await link(ANA, await habit(ANA));
    await train(ANA);
    await expect(h.as(ANA, "select delete_my_account()")).resolves.toBeTruthy();
    expect(await admin("select 1 from workout_logs where owner_id=$1", [ANA])).toEqual([]);
  });
});
