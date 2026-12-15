import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { nextTaskDay, type RepeatRule } from "../../core/src/recurrence";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";
const CAIO = "00000000-0000-0000-0000-00000000000c";
const FORA = "00000000-0000-0000-0000-00000000000f";

let h: Awaited<ReturnType<typeof createDatabase>>;
let family: string;
const personal: Record<string, string> = {};

const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
const value = async <T>(user: string, sql: string, params: unknown[] = []) =>
  Object.values((await rows<Record<string, T>>(user, sql, params))[0] ?? {})[0] as T;
const admin = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await h.db.query<T>(sql, params)).rows;

async function add(
  user: string, space: string, kind: string, data: object = {},
  { shared = false, due = null as string | null } = {},
) {
  const id = randomUUID();
  await h.as(user, "insert into items (id, space_id, owner_id, kind, visibility, title, due_at, data) values ($1,$2,$3,$4,$5,$6,$7,$8)",
    [id, space, user, kind, shared ? "shared" : "private", "Item", due && `${due}T12:00:00-03:00`, JSON.stringify(data)]);
  return id;
}
const addList = async (user: string, space: string, name = "Farmácia") => {
  const id = randomUUID();
  await h.as(user, "insert into lists (id, space_id, owner_id, name, priced) values ($1,$2,$3,$4,true)", [id, space, user, name]);
  return id;
};
const setDone = (user: string, id: string, doneAt: string | null, next = randomUUID()) =>
  value<boolean>(user, "select set_item_done($1,$2,$3)", [id, doneAt, next]);
const successor = async (id: string) =>
  (await admin<{ id: string; data: Record<string, unknown>; due: string }>(
    "select id, data, to_char(due_at at time zone 'America/Sao_Paulo','YYYY-MM-DD') as due from items where previous_task_id = $1", [id]))[0];
const data = async (id: string) => (await admin<{ data: Record<string, unknown> }>("select data from items where id = $1", [id]))[0]!.data;

async function join(guest: string) {
  const code = await value<string>(ANA, "select create_invite($1)", [family]);
  await h.as(guest, "select accept_invite($1)", [code]);
}

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ANA, "Ana"], [BIA, "Bia"], [CAIO, "Caio"], [FORA, "Fora"]] as const) {
    await h.createUser(id, name);
    personal[id] = await value<string>(id, "select id from spaces where kind = 'personal'");
  }
  family = await value<string>(ANA, "select create_family_space()");
  await join(BIA);
  await join(CAIO);
});

describe("banco e app calculam a mesma próxima data", () => {
  const rules: RepeatRule[] = [
    { repeat: "daily" },
    { repeat: "daily", every: 5 },
    { repeat: "weekly", every: 3 },
    { repeat: "weekly", weekdays: [1, 4] },
    { repeat: "weekly", weekdays: [0, 2, 6], every: 2 },
    { repeat: "weekly", weekdays: [3], every: 4 },
    { repeat: "monthly", every: 2 },
    { repeat: "monthly", every: 12 },
    { repeat: "daily", until: "2026-11-20" },
    { repeat: "monthly", until: "2027-02-27" },
  ];
  const dates = [
    ["2026-11-10", "2026-11-10"],
    ["2026-11-15", "2026-11-01"],
    ["2026-01-31", "2026-11-20"],
    ["2026-12-31", "2027-03-02"],
    ["2028-02-29", "2028-02-29"],
  ] as const;

  it.each(rules)("%j", async (rule) => {
    for (const [due, done] of dates) {
      const dbData = { ...rule, ...(rule.repeat === "monthly" ? { repeat_day: Number(due.slice(8)) } : {}) };
      const [result] = await admin<{ next: string | null }>(
        "select to_char(next_task_due($1,$2,$3) at time zone 'America/Sao_Paulo','YYYY-MM-DD') as next",
        [`${due}T12:00:00-03:00`, JSON.stringify(dbData), `${done}T23:00:00-03:00`]);
      expect(result!.next, `${due} → ${done}`).toBe(nextTaskDay(due, rule, Number(due.slice(8)), done));
    }
  });

  it.each([
    { repeat: "daily", every: 0 },
    { repeat: "daily", every: 100 },
    { repeat: "daily", weekdays: [1] },
    { repeat: "weekly", weekdays: [] },
    { repeat: "weekly", weekdays: [7] },
    { repeat: "weekly", weekdays: "1" },
    { repeat: "daily", until: "amanhã" },
  ])("recusa a regra %j", async (rule) => {
    await expect(add(ANA, personal[ANA]!, "task", rule, { due: "2026-11-10" })).rejects.toThrow(/task_repeat_is_valid/);
  });

  it("no fim da repetição, concluir não cria outra", async () => {
    const id = await add(ANA, personal[ANA]!, "task", { repeat: "daily", until: "2026-11-10" }, { due: "2026-11-10" });
    expect(await setDone(ANA, id, "2026-11-10T15:00:00Z")).toBe(true);
    expect(await successor(id)).toBeUndefined();
    expect(await setDone(ANA, id, null)).toBe(true);
  });
});

describe("responsável e rodízio", () => {
  const rotating = (assignee = ANA, rotation = [ANA, BIA, CAIO]) =>
    add(ANA, family, "task", { repeat: "daily", assignee, rotation }, { shared: true, due: "2026-11-10" });

  it("cada repetição passa a vez, mesmo quando outra pessoa conclui", async () => {
    let id: string = await rotating(CAIO);
    const turns = [];
    for (let day = 10; day < 13; day++) {
      await setDone(BIA, id, `2026-11-${day}T15:00:00Z`);
      const next = await successor(id);
      turns.push(next!.data.assignee);
      id = next!.id;
    }
    expect(turns).toEqual([ANA, BIA, CAIO]);
  });

  it("reabrir remove a próxima intocada, mesmo com a vez já trocada", async () => {
    const id = await rotating();
    await setDone(ANA, id, "2026-11-10T15:00:00Z");
    expect(await successor(id)).toBeDefined();
    await setDone(ANA, id, null);
    expect(await successor(id)).toBeUndefined();
  });

  it("reabrir mantém a próxima cuja data foi mudada", async () => {
    const id = await rotating();
    await setDone(ANA, id, "2026-11-10T15:00:00Z");
    const next = await successor(id);
    await h.as(BIA, "update items set due_at = '2026-11-25T15:00:00Z' where id = $1", [next!.id]);
    await setDone(ANA, id, null);
    expect(await successor(id)).toBeDefined();
  });

  it.each([
    ["quem não é do espaço", { assignee: FORA }],
    ["rodízio com alguém de fora", { assignee: ANA, rotation: [ANA, FORA] }],
    ["vez fora do rodízio", { assignee: CAIO, rotation: [ANA, BIA] }],
    ["pessoa repetida", { assignee: ANA, rotation: [ANA, ANA] }],
    ["rodízio de uma pessoa", { assignee: ANA, rotation: [ANA] }],
    ["rodízio sem a vez", { rotation: [ANA, BIA] }],
  ])("recusa %s", async (_, assignment) => {
    await expect(add(ANA, family, "task", assignment, { shared: true })).rejects.toThrow("invalid_assignee");
  });

  it("não há responsável em tarefa privada, nem por edição", async () => {
    await expect(add(ANA, personal[ANA]!, "task", { assignee: ANA })).rejects.toThrow("invalid_assignee");
    const id = await add(ANA, family, "task", {}, { shared: true });
    await expect(h.as(BIA, "update items set data = $2 where id = $1", [id, JSON.stringify({ assignee: FORA })]))
      .rejects.toThrow("invalid_assignee");
    await h.as(BIA, "update items set data = $2 where id = $1", [id, JSON.stringify({ assignee: BIA })]);
    expect(await data(id)).toEqual({ assignee: BIA });
  });

  it("deixar só para si desfaz o responsável", async () => {
    const id = await rotating();
    expect(await value(ANA, "select move_item_to($1,'personal')", [id])).toBe(true);
    expect(await data(id)).toEqual({ repeat: "daily" });
  });

  it("quem sai deixa o rodízio e a vez passa adiante; o histórico fica", async () => {
    const turn = await rotating(CAIO);
    const waiting = await rotating(ANA);
    const pair = await rotating(CAIO, [BIA, CAIO]);
    const single = await add(ANA, family, "task", { assignee: CAIO }, { shared: true });
    const finished = await add(ANA, family, "task", { assignee: CAIO }, { shared: true });
    await setDone(CAIO, finished, "2026-11-10T15:00:00Z");

    await h.as(CAIO, "select leave_family($1)", [family]);

    expect(await data(turn)).toMatchObject({ assignee: ANA, rotation: [ANA, BIA] });
    expect(await data(waiting)).toMatchObject({ assignee: ANA, rotation: [ANA, BIA] });
    expect(await data(pair)).toEqual({ repeat: "daily", assignee: BIA });
    expect(await data(single)).toEqual({});
    expect(await data(finished)).toEqual({ assignee: CAIO });
    // Editar ou reabrir uma tarefa antiga não pode travar por causa de quem saiu.
    await h.as(ANA, "update items set title = 'Outro nome' where id = $1", [finished]);
    await join(CAIO);
  });
});

describe("listas criadas", () => {
  const items = async (list: string) =>
    admin<{ id: string; space_id: string; visibility: string; deleted: boolean }>(
      "select id, space_id, visibility::text, deleted_at is not null as deleted from items where data->>'list' = $1", [list]);
  const listItem = (user: string, space: string, list: string, shared = false, extra: object = {}) =>
    add(user, space, "list_item", { list, ...extra }, { shared });
  const sees = async (user: string, list: string) =>
    (await rows(user, "select 1 from lists where id = $1", [list])).length === 1;

  it("a lista privada é só de quem criou; a da família, de todos", async () => {
    const mine = await addList(ANA, personal[ANA]!);
    const ours = await addList(ANA, family);
    expect([await sees(BIA, mine), await sees(BIA, ours), await sees(FORA, ours)]).toEqual([false, true, false]);
    await expect(addList(FORA, family)).rejects.toThrow(/row-level security/);
    await expect(h.as(BIA, "insert into lists (space_id, owner_id, name) values ($1,$2,'X')", [family, ANA]))
      .rejects.toThrow(/row-level security/);
  });

  it("qualquer membro renomeia; ninguém troca de espaço ou apaga direto", async () => {
    const list = await addList(ANA, family);
    await h.as(BIA, "update lists set name = 'Remédios' where id = $1", [list]);
    await h.as(FORA, "update lists set name = 'Invasão' where id = $1", [list]);
    expect((await admin("select name from lists where id = $1", [list]))[0]).toEqual({ name: "Remédios" });
    await expect(h.as(BIA, "update lists set space_id = $2 where id = $1", [list, personal[BIA]])).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "delete from lists where id = $1", [list])).rejects.toThrow(/permission denied/);
    await expect(h.as(ANA, "update lists set name = '  ' where id = $1", [list])).rejects.toThrow(/lists_name_check/);
  });

  it("o item fica no mesmo espaço da lista", async () => {
    const mine = await addList(ANA, personal[ANA]!);
    await listItem(ANA, personal[ANA]!, mine, false, { quantity: "2 cx" });
    await expect(listItem(ANA, family, mine, true)).rejects.toThrow("list_not_found");
    await expect(listItem(BIA, personal[BIA]!, mine)).rejects.toThrow("list_not_found");
    await expect(listItem(ANA, personal[ANA]!, randomUUID())).rejects.toThrow("list_not_found");
    await expect(listItem(ANA, personal[ANA]!, "market", false, { quantity: "x".repeat(21) })).rejects.toThrow(/list_item_is_valid/);
    const [item] = await items(mine);
    // Um item de lista criada não muda de quem vê sozinho.
    expect(await value(ANA, "select move_item_to($1,'family')", [item!.id])).toBe(false);
  });

  it("excluir leva os itens de todos; só quem criou ou o Dono exclui", async () => {
    const list = await addList(BIA, family);
    await listItem(ANA, family, list, true);
    await listItem(BIA, family, list, true);
    expect(await value(CAIO, "select delete_list($1)", [list])).toBe(false);
    expect(await value(FORA, "select delete_list($1)", [list])).toBe(false);
    expect(await value(BIA, "select delete_list($1)", [list])).toBe(true);
    expect((await items(list)).map((i) => i.deleted)).toEqual([true, true]);
    expect(await value(BIA, "select delete_list($1)", [list])).toBe(true);       // reenvio
    await expect(listItem(ANA, family, list, true)).rejects.toThrow("list_not_found");
  });

  it("mover leva a lista inteira, e só quando todos os itens são de quem criou", async () => {
    const list = await addList(ANA, personal[ANA]!);
    await listItem(ANA, personal[ANA]!, list);
    expect(await value(ANA, "select move_list($1,'family')", [list])).toBe(true);
    expect(await items(list)).toMatchObject([{ space_id: family, visibility: "shared" }]);
    expect(await sees(BIA, list)).toBe(true);
    expect(await value(BIA, "select move_list($1,'personal')", [list])).toBe(false);
    await listItem(BIA, family, list, true);
    expect(await value(ANA, "select move_list($1,'personal')", [list])).toBe(false);
    expect(await sees(BIA, list)).toBe(true);
  });

  it("excluir a conta apaga as listas privadas e deixa as compartilhadas sem autor", async () => {
    const temp: string = randomUUID();
    await h.createUser(temp, "Temp");
    await join(temp);
    const home = await value<string>(temp, "select id from spaces where kind = 'personal'");
    const mine = await addList(temp, home);
    const ours = await addList(temp, family);
    await listItem(temp, family, ours, true);
    await add(temp, family, "task", { assignee: temp }, { shared: true });
    await h.as(temp, "select delete_my_account()");
    expect(await admin("select 1 from lists where id = $1", [mine])).toEqual([]);
    expect(await admin("select owner_id from lists where id = $1", [ours])).toEqual([{ owner_id: null }]);
    expect(await admin("select 1 from items where data->>'assignee' = $1", [temp])).toEqual([]);
  });

  it("o ícone da lista é de quem está no espaço e aceita só nomes da galeria", async () => {
    const list = await addList(BIA, family);
    const icon = (user: string, value: string | null) =>
      h.as(user, "update lists set icon = $2 where id = $1 returning id", [list, value]);
    expect((await icon(ANA, "fruit")).rows).toHaveLength(1);
    expect(await admin("select icon from lists where id = $1", [list])).toEqual([{ icon: "fruit" }]);
    // Tirar o ícone volta ao nulo.
    expect((await icon(BIA, null)).rows).toHaveLength(1);
    expect(await admin("select icon from lists where id = $1", [list])).toEqual([{ icon: null }]);
    // Quem é de fora não enxerga a lista e não altera nada.
    expect((await icon(FORA, "home")).rows).toHaveLength(0);
    // Só letras minúsculas e hífen.
    await expect(icon(ANA, "Fruta 1")).rejects.toThrow();
    await expect(h.as(ANA, "update lists set name = name, owner_id = $2 where id = $1", [list, ANA])).rejects.toThrow(/permission denied/);
  });

  it("um espaço com lista criada não é descartado ao aceitar outro convite", async () => {
    const other = await value<string>(FORA, "select create_family_space()");
    await addList(FORA, other);
    await expect(join(FORA)).rejects.toThrow("already_in_family");
  });

  it("sem sessão, nada", async () => {
    await expect(rows(null, "select * from lists")).rejects.toThrow(/permission denied/);
    await expect(rows(null, "select delete_list($1)", [randomUUID()])).rejects.toThrow(/permission denied/);
    await expect(rows(null, "select move_list($1,'family')", [randomUUID()])).rejects.toThrow(/permission denied/);
    for (const call of ["task_assignment($1,'{}'::jsonb,true)", "is_active_adult($1,'x')"]) {
      await expect(rows(ANA, `select ${call}`, [family])).rejects.toThrow(/permission denied/);
    }
  });
});

describe("meta do hábito", () => {
  it.each([{}, { weekdays: [1, 3] }, { times_per_week: 3 }])("aceita %j", async (goal) => {
    await expect(add(ANA, personal[ANA]!, "habit", goal)).resolves.toBeTruthy();
  });

  it.each([{ weekdays: [] }, { weekdays: [8] }, { times_per_week: 7 }, { times_per_week: "2" }, { weekdays: [1], times_per_week: 2 }])(
    "recusa %j",
    async (goal) => {
      await expect(add(ANA, personal[ANA]!, "habit", goal)).rejects.toThrow(/habit_goal_is_valid/);
    },
  );
});

describe("receitas", () => {
  const step = (id: string, title = "Massa", text = "Misture.") => ({ id, title, text });
  const newRecipe = async (user: string, space: string, recipe = true) => {
    const id = randomUUID();
    await h.as(user, "insert into lists (id, space_id, owner_id, name, recipe) values ($1,$2,$3,'Bolo',$4)", [id, space, user, recipe]);
    return id;
  };
  const setSteps = (user: string, list: string, steps: unknown) =>
    h.as(user, "update lists set steps = $2::jsonb where id = $1 returning id", [list, JSON.stringify(steps)]);

  it("guarda os passos na ordem, e quem está no espaço também edita", async () => {
    const list = await newRecipe(BIA, family);
    expect((await setSteps(BIA, list, [step("aaaa1111"), step("bbbb2222", "Cobertura")])).rows).toHaveLength(1);
    expect((await setSteps(ANA, list, [step("bbbb2222", "Cobertura"), step("aaaa1111")])).rows).toHaveLength(1);
    const [row] = await admin("select steps from lists where id = $1", [list]);
    expect((row!.steps as { id: string }[]).map((s) => s.id)).toEqual(["bbbb2222", "aaaa1111"]);
  });

  it("quem é de fora não vê nem altera", async () => {
    const list = await newRecipe(BIA, family);
    expect((await setSteps(FORA, list, [step("aaaa1111")])).rows).toHaveLength(0);
    expect(await admin("select steps from lists where id = $1", [list])).toEqual([{ steps: [] }]);
  });

  it("recusa passo inválido, repetido, longo demais ou numa lista que não é receita", async () => {
    const list = await newRecipe(ANA, personal[ANA]!);
    await expect(setSteps(ANA, list, [step("aaaa1111", "  ")])).rejects.toThrow();
    await expect(setSteps(ANA, list, [step("aaaa1111"), step("aaaa1111")])).rejects.toThrow();
    await expect(setSteps(ANA, list, [step("aaaa1111", "ok", "x".repeat(2001))])).rejects.toThrow();
    await expect(setSteps(ANA, list, [{ id: "aaaa1111", title: "ok" }])).rejects.toThrow();
    await expect(setSteps(ANA, list, Array.from({ length: 31 }, (_, n) => step(`id${String(n).padStart(4, "0")}`)))).rejects.toThrow();
    const plain = await newRecipe(ANA, personal[ANA]!, false);
    await expect(setSteps(ANA, plain, [step("aaaa1111")])).rejects.toThrow();
  });

  it("sem sessão, nada", async () => {
    const list = await newRecipe(ANA, personal[ANA]!);
    await expect(setSteps(null as unknown as string, list, [])).rejects.toThrow(/permission denied/);
  });

  describe("converter uma lista em receita e voltar (RN-209)", () => {
    const setRecipe = (user: string, list: string, recipe: boolean, steps?: unknown) =>
      h.as(
        user,
        steps === undefined
          ? "update lists set recipe = $2 where id = $1 returning id"
          : "update lists set recipe = $2, steps = $3::jsonb where id = $1 returning id",
        steps === undefined ? [list, recipe] : [list, recipe, JSON.stringify(steps)],
      );

    it("quem está no espaço transforma a lista comum em receita, e ela passa a aceitar passos", async () => {
      const list = await newRecipe(BIA, family, false);
      expect((await setRecipe(ANA, list, true)).rows).toHaveLength(1);
      expect((await setSteps(BIA, list, [step("aaaa1111")])).rows).toHaveLength(1);
      expect(await admin("select recipe from lists where id = $1", [list])).toEqual([{ recipe: true }]);
    });

    it("quem é de fora não converte", async () => {
      const list = await newRecipe(BIA, family, false);
      expect((await setRecipe(FORA, list, true)).rows).toHaveLength(0);
      expect(await admin("select recipe from lists where id = $1", [list])).toEqual([{ recipe: false }]);
    });

    it("voltar a ser lista comum exige apagar os passos no mesmo comando", async () => {
      const list = await newRecipe(ANA, personal[ANA]!);
      await setSteps(ANA, list, [step("aaaa1111")]);
      await expect(setRecipe(ANA, list, false)).rejects.toThrow(/list_steps_are_valid/);
      expect((await setRecipe(ANA, list, false, [])).rows).toHaveLength(1);
      expect(await admin("select recipe, steps from lists where id = $1", [list])).toEqual([{ recipe: false, steps: [] }]);
    });

    it("os itens da lista continuam onde estavam, nos dois sentidos", async () => {
      const list = await newRecipe(ANA, personal[ANA]!, false);
      await add(ANA, personal[ANA]!, "list_item", { list }, {});
      await setRecipe(ANA, list, true);
      await setRecipe(ANA, list, false, []);
      expect(await admin("select count(*)::int as n from items where kind = 'list_item' and data->>'list' = $1", [list])).toEqual([{ n: 1 }]);
    });

    it("sem sessão, nada", async () => {
      const list = await newRecipe(ANA, personal[ANA]!, false);
      await expect(setRecipe(null as unknown as string, list, true)).rejects.toThrow(/permission denied/);
    });
  });
});
