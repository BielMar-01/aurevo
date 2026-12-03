import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";

let h: Awaited<ReturnType<typeof createDatabase>>;
let home: string;
const insert = (kind: string, data: object) =>
  h.as(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,$4,'private','x',$5)",
    [randomUUID(), home, ANA, kind, JSON.stringify(data)]).then(() => "ok", (e: Error) => e.message);
const step = (id: string, title = "Lixar", done = false) => ({ id, title, done });

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  home = (await h.as<{ id: string }>(ANA, "select id from spaces where kind = 'personal'")).rows[0]!.id;
});

describe("etiquetas da tarefa", () => {
  it("aceita até 5 textos curtos e diferentes, só em tarefa", async () => {
    expect(await insert("task", { tags: ["casa", "saúde", "trabalho remoto"] })).toBe("ok");
    expect(await insert("task", { tags: [] })).toBe("ok");
    expect(await insert("task", { tags: ["a", "b", "c", "d", "e", "f"] })).toMatch(/task_tags_are_valid/);
    expect(await insert("task", { tags: ["casa", "casa"] })).toMatch(/task_tags_are_valid/);
    expect(await insert("task", { tags: ["x".repeat(21)] })).toMatch(/task_tags_are_valid/);
    expect(await insert("task", { tags: ["!x"] })).toMatch(/task_tags_are_valid/);
    expect(await insert("task", { tags: [""] })).toMatch(/task_tags_are_valid/);
    expect(await insert("task", { tags: [1] })).toMatch(/task_tags_are_valid/);
    expect(await insert("task", { tags: "casa" })).toMatch(/task_tags_are_valid/);
    expect(await insert("habit", { tags: ["casa"] })).toMatch(/task_tags_are_valid/);
  });
});

describe("etapas da tarefa", () => {
  it("aceita até 20 etapas completas e diferentes, só em tarefa sem repetição", async () => {
    expect(await insert("task", { steps: [step("aaaa1111"), step("bbbb2222", "Pintar", true)] })).toBe("ok");
    expect(await insert("task", { steps: [] })).toBe("ok");
    const many = Array.from({ length: 21 }, (_, i) => step(`id${String(i).padStart(4, "0")}`));
    expect(await insert("task", { steps: many })).toMatch(/task_steps_are_valid/);
    expect(await insert("task", { steps: many.slice(0, 20) })).toBe("ok");
    expect(await insert("task", { steps: [step("aaaa1111"), step("aaaa1111")] })).toMatch(/task_steps_are_valid/);
    expect(await insert("task", { steps: [step("AAAA")] })).toMatch(/task_steps_are_valid/);
    expect(await insert("task", { steps: [step("aaaa1111", "")] })).toMatch(/task_steps_are_valid/);
    expect(await insert("task", { steps: [step("aaaa1111", "x".repeat(101))] })).toMatch(/task_steps_are_valid/);
    expect(await insert("task", { steps: [{ id: "aaaa1111", title: "x" }] })).toMatch(/task_steps_are_valid/);
    expect(await insert("task", { steps: [{ ...step("aaaa1111"), extra: 1 }] })).toMatch(/task_steps_are_valid/);
    expect(await insert("task", { steps: [{ ...step("aaaa1111"), done: "sim" }] })).toMatch(/task_steps_are_valid/);
    // Uma tarefa que repete precisa de data; com data, só as etapas a recusam.
    const repeating = (data: object) =>
      h.as(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title, data, due_at) values ($1,$2,$3,'task','private','x',$4, now())",
        [randomUUID(), home, ANA, JSON.stringify(data)]).then(() => "ok", (e: Error) => e.message);
    expect(await repeating({ repeat: "daily" })).toBe("ok");
    expect(await repeating({ steps: [step("aaaa1111")], repeat: "daily" })).toMatch(/task_steps_are_valid/);
    expect(await insert("habit", { steps: [step("aaaa1111")] })).toMatch(/task_steps_are_valid/);
  });
});

describe("marcar etapa", () => {
  const BIA = "00000000-0000-0000-0000-00000000000b";
  const read = async (user: string, id: string) =>
    (await h.as<{ data: { steps: { id: string; done: boolean }[] } }>(user, "select data from items where id = $1", [id])).rows[0]?.data.steps;

  it("troca só a etapa pedida, na mesma ordem, e só para quem enxerga a tarefa", async () => {
    await h.createUser(BIA, "Bia");
    const id = randomUUID();
    await h.as(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'task','private','x',$4)",
      [id, home, ANA, JSON.stringify({ steps: [step("aaaa1111"), step("bbbb2222", "Pintar"), step("cccc3333", "Limpar")] })]);
    expect(await h.as(ANA, "select set_task_step($1,'bbbb2222',true)", [id]).then((r) => Object.values(r.rows[0]!)[0])).toBe(true);
    expect(await read(ANA, id)).toEqual([
      { id: "aaaa1111", title: "Lixar", done: false },
      { id: "bbbb2222", title: "Pintar", done: true },
      { id: "cccc3333", title: "Limpar", done: false },
    ]);
    // Repetir dá o mesmo; desmarcar volta; etapa ou tarefa que não existe devolve false.
    await h.as(ANA, "select set_task_step($1,'bbbb2222',true)", [id]);
    await h.as(ANA, "select set_task_step($1,'bbbb2222',false)", [id]);
    expect((await read(ANA, id))!.map((s) => s.done)).toEqual([false, false, false]);
    const answer = async (user: string, item: string, stepId: string) =>
      Object.values((await h.as(user, "select set_task_step($1,$2,true)", [item, stepId])).rows[0]!)[0];
    expect(await answer(ANA, id, "zzzz9999")).toBe(false);
    expect(await answer(ANA, randomUUID(), "aaaa1111")).toBe(false);
    // Tarefa só da Ana: a Bia não mexe.
    expect(await answer(BIA, id, "aaaa1111")).toBe(false);
    expect((await read(ANA, id))!.map((s) => s.done)).toEqual([false, false, false]);
    await expect(h.as(null, "select set_task_step($1,'aaaa1111',true)", [id])).rejects.toThrow(/permission denied|not_authenticated|jwt/i);
  });
});
