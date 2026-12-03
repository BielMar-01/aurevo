import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ANA = "00000000-0000-0000-0000-00000000000a";

let h: Awaited<ReturnType<typeof createDatabase>>;
let home: string;
const run = (sql: string, params: unknown[] = []) =>
  h.as(ANA, sql, params).then(() => "ok", (e: Error) => e.message);
const item = (title: string, data: object = {}) =>
  run("insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$2,$3,'task','private',$4,$5)",
    [randomUUID(), home, ANA, title, JSON.stringify(data)]);

beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(ANA, "Ana");
  home = (await h.as<{ id: string }>(ANA, "select id from spaces where kind = 'personal'")).rows[0]!.id;
});

describe("limites de tamanho pela API do banco", () => {
  it("o nome do perfil tem de 1 a 80 letras", async () => {
    expect(await run("update profiles set display_name = $1 where id = $2", ["N".repeat(80), ANA])).toBe("ok");
    for (const bad of ["", "   ", "N".repeat(81), "N".repeat(5000)]) {
      expect(await run("update profiles set display_name = $1 where id = $2", [bad, ANA])).toMatch(/profile_name_is_valid/);
    }
  });

  it("o título do item tem de 1 a 200 letras e o corpo até 20 mil caracteres", async () => {
    expect(await item("T".repeat(200))).toBe("ok");
    expect(await item("T".repeat(201))).toMatch(/item_title_is_valid/);
    expect(await item("   ")).toMatch(/item_title_is_valid/);
    expect(await item("ok", { blob: "B".repeat(19000) })).toBe("ok");
    expect(await item("ok", { blob: "B".repeat(300000) })).toMatch(/item_data_is_small/);
  });

  it("a cobrança de terceiros e os alertas silenciados têm teto", async () => {
    const receivable = (name: string, reason: string | null) =>
      run("insert into receivables (owner_id, debtor_name, reason, amount_cents) values ($1,$2,$3,100)", [ANA, name, reason]);
    expect(await receivable("Bia", "x".repeat(200))).toBe("ok");
    expect(await receivable("Bia", "x".repeat(201))).toMatch(/receivable_text_is_valid/);
    expect(await receivable("B".repeat(81), null)).toMatch(/receivable_text_is_valid/);
    expect(await receivable("", null)).toMatch(/receivable_text_is_valid/);
    const muted = (list: string[]) => run("insert into money_settings (user_id, muted_alerts) values ($1,$2) on conflict (user_id) do update set muted_alerts = excluded.muted_alerts", [ANA, list]);
    expect(await muted(["bill", "goal"])).toBe("ok");
    expect(await muted(Array(51).fill("x"))).toMatch(/muted_alerts_are_small/);
    expect(await muted(["x".repeat(2500)])).toMatch(/muted_alerts_are_small/);
  });
});
