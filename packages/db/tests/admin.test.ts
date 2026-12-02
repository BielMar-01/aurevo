import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const ADM = "00000000-0000-0000-0000-0000000002aa";
const ANA = "00000000-0000-0000-0000-0000000002a1";
const BIA = "00000000-0000-0000-0000-0000000002a2";

let h: Awaited<ReturnType<typeof createDatabase>>;
const rows = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<T>(user, sql, params)).rows;
/** O administrador chama como quem já passou pela verificação em duas etapas. */
const call = async <T>(user: string | null, sql: string, params: unknown[] = []) =>
  Object.values((await h.as<Record<string, T>>(user, sql, params, user === ADM ? "aal2" : "aal1")).rows[0] ?? {})[0] as T;
const fails = (user: string | null, sql: string, params: unknown[] = []) =>
  rows(user, sql, params).then(
    () => undefined,
    (error: Error) => error.message,
  );

interface Account {
  id: string; name: string; email: string; plan: string; status: string; is_admin: boolean; confirmed: boolean;
}

beforeAll(async () => {
  h = await createDatabase();
  for (const [id, name] of [[ADM, "Admin"], [ANA, "Ana"], [BIA, "Bia"]] as const) await h.createUser(id, name);
  await h.db.query("insert into admins (user_id, level) values ($1, 'owner')", [ADM]);
  // Conteúdo pessoal que o painel jamais pode mostrar.
  const personal = (await rows<{ id: string }>(ANA, "select id from spaces where kind='personal'"))[0]!.id;
  await rows(ANA, "insert into items (id, space_id, owner_id, kind, visibility, title) values ($1,$2,$3,'task','private','SEGREDO-DA-ANA')", [randomUUID(), personal, ANA]);
  await rows(ANA, "insert into accounts (id, owner_id, name, kind, opening_balance_cents) values ($1,$2,'Banco secreto','checking',123456789)", [randomUUID(), ANA]).catch(() => undefined);
});

describe("quem é administrador", () => {
  it("is_admin só é verdadeiro para quem tem o papel", async () => {
    expect(await call(ADM, "select is_admin()")).toBe(true);
    expect(await call(ANA, "select is_admin()")).toBe(false);
  });

  it("sem a verificação em duas etapas, nem o administrador entra", async () => {
    for (const sql of ["select admin_overview()", "select admin_accounts()", "select admin_plans()", "select admin_errors()"]) {
      expect(await fails(ADM, sql), sql).toMatch(/not_admin/);
    }
    // is_admin continua verdadeiro: serve só para mostrar o atalho; quem decide é o segundo fator.
    expect(await call(ADM, "select is_admin()")).toBe(true);
  });

  it("as funções do painel recusam quem não é administrador e quem não entrou", async () => {
    for (const sql of ["select admin_overview()", "select admin_accounts()", "select admin_plans()"]) {
      expect(await fails(ANA, sql), sql).toMatch(/not_admin/);
      expect(await fails(null, sql), sql).toBeDefined();
    }
  });

  it("ninguém lê nem escreve as tabelas de administração, nem o administrador", async () => {
    for (const user of [ANA, ADM]) {
      for (const table of ["admins", "plans", "subscriptions", "admin_log"]) {
        expect(await fails(user, `select * from ${table}`), `${user} lê ${table}`).toMatch(/permission denied/);
      }
    }
    expect(await fails(ANA, "insert into admins (user_id, level) values ($1, 'owner')", [ANA])).toMatch(/permission denied/);
    expect(await fails(ANA, "insert into subscriptions (user_id, plan_id, status, source) values ($1,'free','active','paid')", [ANA])).toMatch(/permission denied/);
    expect(await call(ANA, "select is_admin()")).toBe(false);
  });

  it("não dá para virar administrador pelo perfil", async () => {
    expect(await fails(ANA, "update profiles set display_name = 'Ana' where id = $1", [ANA])).toBeUndefined();
    expect(await fails(ANA, "update admins set level = 'owner'")).toMatch(/permission denied/);
  });
});

describe("o que o administrador vê", () => {
  it("visão geral: só contagens", async () => {
    const o = await call<{ accounts: number; new_7d: number; active_7d: number; by_plan: Array<{ plan: string; accounts: number }>; spaces: Record<string, number> }>(ADM, "select admin_overview()");
    expect(Number(o.accounts)).toBe(3);
    expect(Number(o.new_7d)).toBe(3);
    expect(o.by_plan).toEqual([{ plan: "free", name: "Grátis", accounts: 3 }]);
    expect(Object.keys(o.spaces).sort()).toEqual(["couple", "family", "group"]);
  });

  it("contas: metadados, busca por e-mail e nome, páginas", async () => {
    const all = await call<{ total: number; rows: Account[] }>(ADM, "select admin_accounts()");
    expect(Number(all.total)).toBe(3);
    expect(all.rows.map((r) => r.name).sort()).toEqual(["Admin", "Ana", "Bia"]);
    expect(all.rows.find((r) => r.name === "Admin")!.is_admin).toBe(true);
    expect(all.rows.find((r) => r.name === "Ana")).toMatchObject({ plan: "Grátis", status: "active", confirmed: true });

    const byEmail = await call<{ total: number; rows: Account[] }>(ADM, "select admin_accounts($1)", ["bia@t"]);
    expect(byEmail.rows.map((r) => r.name)).toEqual(["Bia"]);
    expect(Number((await call<{ total: number }>(ADM, "select admin_accounts($1)", ["ANA"])).total)).toBe(1);
    // Curingas digitados são texto comum, não padrão.
    expect(Number((await call<{ total: number }>(ADM, "select admin_accounts($1)", ["%"])).total)).toBe(0);
    expect(Number((await call<{ total: number }>(ADM, "select admin_accounts($1)", ["_"])).total)).toBe(0);

    const page = await call<{ rows: Account[] }>(ADM, "select admin_accounts('', 2, 2)");
    expect(page.rows).toHaveLength(1);
    expect((await call<{ rows: Account[] }>(ADM, "select admin_accounts('', 1000, -5)")).rows).toHaveLength(3);
  });

  it("nada de conteúdo pessoal sai pelo painel", async () => {
    const text = JSON.stringify([
      await call(ADM, "select admin_overview()"),
      await call(ADM, "select admin_accounts()"),
      await call(ADM, "select admin_plans()"),
    ]);
    for (const secret of ["SEGREDO", "Banco secreto", "123456789"]) expect(text).not.toContain(secret);
    // E o administrador continua sem ler o conteúdo das contas pelo caminho comum.
    expect(await rows(ADM, "select 1 from items where title = 'SEGREDO-DA-ANA'")).toHaveLength(0);
  });

  it("a assinatura aparece na lista e nas contagens por plano", async () => {
    await h.db.query("insert into plans (id, name, sort) values ('pro', 'Pessoal', 1)");
    await h.db.query("insert into subscriptions (user_id, plan_id, status, source) values ($1,'pro','trial','trial')", [BIA]);
    const bia = (await call<{ rows: Account[] }>(ADM, "select admin_accounts('Bia')")).rows[0]!;
    expect(bia).toMatchObject({ plan: "Pessoal", status: "trial" });
    const plans = await call<Array<{ id: string; accounts: number }>>(ADM, "select admin_plans()");
    expect(plans.map((p) => [p.id, Number(p.accounts)])).toEqual([["free", 2], ["pro", 1]]);
  });

  it("as falhas do app aparecem agrupadas, sem quem foi nem o detalhe", async () => {
    for (const [user, message] of [[ANA, "Falhou ao salvar"], [BIA, "Falhou ao salvar"], [ANA, "Outra falha"]] as const) {
      await h.db.query("insert into app_errors (user_id, source, screen, message, detail) values ($1,'screen','/hoje',$2,'pilha secreta')", [user, message]);
    }
    const errors = await call<Array<{ message: string; occurrences: number; people: number }>>(ADM, "select admin_errors()");
    const saved = errors.find((e) => e.message === "Falhou ao salvar")!;
    expect([Number(saved.occurrences), Number(saved.people)]).toEqual([2, 2]);
    expect(JSON.stringify(errors)).not.toMatch(/pilha secreta|user_id|detail/);
    expect(Number((await call<{ errors_24h: number }>(ADM, "select admin_overview()")).errors_24h)).toBe(3);
    expect(await fails(ANA, "select admin_errors()")).toMatch(/not_admin/);
  });

  it("a consulta de contas fica registrada, com o termo buscado", async () => {
    const log = (await h.db.query<{ action: string; detail: { search: string } }>("select action, detail from admin_log order by id")).rows;
    expect(log.length).toBeGreaterThan(0);
    expect(log.every((l) => l.action === "list_accounts")).toBe(true);
    expect(log.some((l) => l.detail.search === "bia@t")).toBe(true);
  });
});
