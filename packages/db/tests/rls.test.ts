import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const GABRIEL = "00000000-0000-0000-0000-00000000000a";
const MARIANA = "00000000-0000-0000-0000-00000000000b";
const INTRUSO = "00000000-0000-0000-0000-00000000000c";

const COUPLE = "11111111-1111-1111-1111-111111111111";
const FAMILY = "22222222-2222-2222-2222-222222222222";
const PRIVATE_ITEM = "aaaaaaaa-0000-0000-0000-000000000001";
const SHARED_ITEM = "aaaaaaaa-0000-0000-0000-000000000002";
const MISSION = "aaaaaaaa-0000-0000-0000-000000000003";
const BIG_MISSION = "aaaaaaaa-0000-0000-0000-000000000004";
const ALICE = "cccccccc-0000-0000-0000-000000000001";
const SHARED_TASK = "aaaaaaaa-0000-0000-0000-000000000007";

let h: Awaited<ReturnType<typeof createDatabase>>;
let gabrielPersonal: string;

const count = async (user: string | null, sql: string, params: unknown[] = []) =>
  (await h.as<{ n: number }>(user, `select count(*)::int as n from ${sql}`, params)).rows[0]!.n;

// Os testes compartilham o banco e rodam na ordem em que aparecem.
beforeAll(async () => {
  h = await createDatabase();
  await h.createUser(GABRIEL, "Gabriel");
  await h.createUser(MARIANA, "Mariana");
  await h.createUser(INTRUSO, "Intruso");

  // Espaço de família ainda não tem fluxo no app: os dois são criados direto no banco.
  await h.db.query("insert into spaces (id, kind, name, owner_id) values ($1,'couple','Casal',$3), ($2,'family','Família',$3)", [COUPLE, FAMILY, GABRIEL]);
  await h.as(GABRIEL, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$3,$4,'task','private','Privado','{}'), ($2,$3,$4,'list_item','shared','Comprar leite','{\"list\":\"market\"}')", [PRIVATE_ITEM, SHARED_ITEM, COUPLE, GABRIEL]);
  await h.as(GABRIEL, "insert into items (id, space_id, owner_id, kind, visibility, title) values ($1,$2,$3,'task','shared','Tarefa compartilhada')", [SHARED_TASK, COUPLE, GABRIEL]);
  await h.db.query("insert into invites (space_id, created_by, code) values ($1,$2,'AUR-CASAL1'), ($1,$2,'AUR-EXPIRA')", [COUPLE, GABRIEL]);
  await h.db.query("update invites set expires_at = now() - interval '1 day' where code = 'AUR-EXPIRA'");
  // Perfil dependente: ainda sem fluxo no app, então é criado direto no banco.
  await h.db.query("insert into space_members (id, space_id, display_name, role, pin_hash) values ($1,$2,'Alice','dependent','segredo')", [ALICE, FAMILY]);
  await h.as(GABRIEL, "insert into items (id, space_id, owner_id, kind, visibility, title, data) values ($1,$3,$4,'kid_mission','shared','Arrumar a cama',$5), ($2,$3,$4,'kid_mission','shared','Lavar o carro',$6)", [MISSION, BIG_MISSION, FAMILY, GABRIEL, '{"points":10,"status":"pending_approval"}', '{"points":50,"status":"pending_approval"}']);

  gabrielPersonal = (await h.db.query<{ id: string }>("select id from spaces where owner_id = $1 and kind = 'personal'", [GABRIEL])).rows[0]!.id;
});

describe("cadastro", () => {
  it("cria perfil, espaço Pessoal e vínculo de dono", async () => {
    expect(await count(GABRIEL, "profiles")).toBe(1);
    expect(await count(GABRIEL, "space_members where space_id = $1 and role = 'owner'", [gabrielPersonal])).toBe(1);
  });

  it("não deixa criar outro espaço Pessoal", async () => {
    await expect(h.db.query("insert into spaces (kind, name, owner_id) values ('personal','Outro',$1)", [GABRIEL])).rejects.toThrow(/spaces_one_personal/);
  });

  it("não mostra o espaço Pessoal nem o perfil de outra pessoa", async () => {
    expect(await count(MARIANA, "spaces where id = $1", [gabrielPersonal])).toBe(0);
    expect(await count(MARIANA, "profiles where id = $1", [GABRIEL])).toBe(0);
  });

  it("não entrega nada a quem não entrou", async () => {
    await expect(h.as(null, "select * from items")).rejects.toThrow(/permission denied/);
    await expect(h.as(null, "select * from preview_invite('AUR-CASAL1')")).rejects.toThrow(/permission denied/);
  });
});

describe("convites", () => {
  it("quem não é do espaço não cria convite para ele", async () => {
    await expect(h.as(INTRUSO, "select create_invite($1)", [COUPLE])).rejects.toThrow("cannot_invite");
  });

  it("o espaço Pessoal não aceita convite", async () => {
    await expect(h.as(GABRIEL, "select create_invite($1)", [gabrielPersonal])).rejects.toThrow("cannot_invite");
  });

  it("espaço e convite não são gravados direto na tabela", async () => {
    await expect(h.as(GABRIEL, "insert into invites (space_id, created_by, code) values ($1,$2,'AAAAAAAA')", [COUPLE, GABRIEL])).rejects.toThrow(/permission denied/);
    await expect(h.as(GABRIEL, "insert into spaces (kind, name, owner_id) values ('couple','Outro',$1)", [GABRIEL])).rejects.toThrow(/permission denied/);
  });

  it("convite expirado não tem pré-visualização nem aceite", async () => {
    expect(await count(MARIANA, "preview_invite('AUR-EXPIRA')")).toBe(0);
    await expect(h.as(MARIANA, "select accept_invite('AUR-EXPIRA')")).rejects.toThrow("invite_unavailable");
  });

  it("aceite grava só o que a pessoa ligou", async () => {
    await h.as(MARIANA, "select accept_invite('AUR-CASAL1', $1)", ['{"shopping":true,"personal_finance":false}']);
    expect(await count(MARIANA, "space_shares where key = 'personal_finance' and enabled")).toBe(0);
    expect(await count(MARIANA, "space_shares where key = 'shopping' and enabled")).toBe(1);
  });

  it("é de uso único", async () => {
    await expect(h.as(INTRUSO, "select accept_invite('AUR-CASAL1')")).rejects.toThrow("invite_unavailable");
  });

  it("membro comum não convida", async () => {
    await expect(h.as(MARIANA, "select create_invite($1)", [COUPLE])).rejects.toThrow("cannot_invite");
  });

  it("casal não passa de duas pessoas", async () => {
    await h.db.query("insert into invites (space_id, created_by, code) values ($1,$2,'AUR-TERCEIRO')", [COUPLE, GABRIEL]);
    await expect(h.as(INTRUSO, "select accept_invite('AUR-TERCEIRO')")).rejects.toThrow("space_full");
  });
});

describe("itens", () => {
  it("membro vê o compartilhado e não vê o privado", async () => {
    expect(await count(MARIANA, "items where id = $1", [SHARED_ITEM])).toBe(1);
    expect(await count(MARIANA, "items where id = $1", [PRIVATE_ITEM])).toBe(0);
  });

  it("quem não é membro não vê nenhum item", async () => {
    expect(await count(INTRUSO, "items")).toBe(0);
  });

  it("membro não altera item privado", async () => {
    const result = await h.as(MARIANA, "update items set title = 'x' where id = $1", [PRIVATE_ITEM]);
    expect(result.affectedRows).toBe(0);
  });

  it("membro conclui item compartilhado", async () => {
    const result = await h.as(MARIANA, "update items set done_at = now() where id = $1", [SHARED_ITEM]);
    expect(result.affectedRows).toBe(1);
  });

  it.each([
    ["assumir a posse", `owner_id = '${MARIANA}'`, "immutable_column"],
    ["apagar o autor", "owner_id = null", "immutable_column"],
    ["mudar de espaço", `space_id = '${FAMILY}'`, "immutable_column"],
    ["esconder do dono", "visibility = 'private'", "only_owner_changes_visibility"],
    ["excluir", "deleted_at = now()", "only_owner_deletes"],
  ])("membro não consegue %s de uma tarefa compartilhada", async (_, change, error) => {
    await expect(h.as(MARIANA, `update items set ${change} where id = $1`, [SHARED_TASK])).rejects.toThrow(error);
  });
});

describe("hábitos", () => {
  const PRIVATE_HABIT = "aaaaaaaa-0000-0000-0000-000000000005";
  const SHARED_HABIT = "aaaaaaaa-0000-0000-0000-000000000006";
  const check = (user: string, item: string, day = "2026-11-27") =>
    h.as(user, "insert into habit_checks (item_id, day, user_id) values ($1,$2,$3)", [item, day, user]);

  beforeAll(async () => {
    await h.as(GABRIEL, "insert into items (id, space_id, owner_id, kind, visibility, title) values ($1,$3,$4,'habit','private','Ler'), ($2,$3,$4,'habit','shared','Caminhar')", [PRIVATE_HABIT, SHARED_HABIT, COUPLE, GABRIEL]);
    await check(GABRIEL, PRIVATE_HABIT);
    await check(GABRIEL, SHARED_HABIT);
  });

  it("o mesmo dia não conta duas vezes", async () => {
    await expect(check(GABRIEL, PRIVATE_HABIT)).rejects.toThrow(/duplicate key/);
  });

  it("membro vê só os dias do hábito compartilhado", async () => {
    expect(await count(MARIANA, "habit_checks")).toBe(1);
    expect(await count(INTRUSO, "habit_checks")).toBe(0);
  });

  it("ninguém marca nem desmarca o hábito de outra pessoa", async () => {
    await expect(check(MARIANA, SHARED_HABIT, "2026-11-26")).rejects.toThrow(/row-level security/);
    const result = await h.as(MARIANA, "delete from habit_checks");
    expect(result.affectedRows).toBe(0);
  });

  it("não marca dia em item que não é hábito", async () => {
    await expect(check(GABRIEL, PRIVATE_ITEM)).rejects.toThrow(/row-level security/);
  });

  it("o dono desmarca o próprio dia", async () => {
    const result = await h.as(GABRIEL, "delete from habit_checks where item_id = $1", [PRIVATE_HABIT]);
    expect(result.affectedRows).toBe(1);
  });
});

describe("transações e quem me deve", () => {
  const ACCOUNT = "dddddddd-0000-0000-0000-000000000001";

  beforeAll(async () => {
    await h.as(GABRIEL, "insert into accounts (id, owner_id, name, kind) values ($1,$2,'Banco','checking')", [ACCOUNT, GABRIEL]);
    // Ainda não há fluxo para lançamento compartilhado: criado direto no banco para testar a leitura.
    await h.db.query("insert into transactions (space_id, owner_id, account_id, kind, visibility, amount_cents, occurred_on) values ($1,$2,$3,'expense','private',-100,'2026-11-27'), ($1,$2,$3,'expense','shared',-200,'2026-11-27')", [COUPLE, GABRIEL, ACCOUNT]);
    await h.as(GABRIEL, "insert into receivables (owner_id, debtor_name, amount_cents) values ($1,'Giovanna',6000)", [GABRIEL]);
  });

  it("membro vê só a transação compartilhada, sem a conta nem o saldo", async () => {
    expect(await count(MARIANA, "transactions")).toBe(1);
    expect(await count(MARIANA, "accounts")).toBe(0);
    await expect(h.as(MARIANA, "update transactions set amount_cents = -1")).rejects.toThrow(/permission denied/);
  });

  it("o que alguém me deve é só meu", async () => {
    expect(await count(GABRIEL, "receivables")).toBe(1);
    expect(await count(MARIANA, "receivables")).toBe(0);
  });
});

describe("Modo Kids", () => {
  beforeAll(async () => {
    await h.db.query("insert into invites (space_id, created_by, code) values ($1,$2,'AUR-FAMILIA')", [FAMILY, GABRIEL]);
    await h.as(MARIANA, "select accept_invite('AUR-FAMILIA')");
  });

  it("ninguém lê o PIN", async () => {
    await expect(h.as(MARIANA, "select pin_hash from space_members")).rejects.toThrow(/permission denied/);
  });

  it("ninguém grava pontos direto", async () => {
    await expect(h.as(GABRIEL, "insert into point_ledger (space_id, member_id, delta, reason) values ($1,$2,99,'x')", [FAMILY, ALICE])).rejects.toThrow(/permission denied/);
  });

  it("membro comum não aprova nem edita missão", async () => {
    await expect(h.as(MARIANA, "select approve_mission($1,$2)", [MISSION, ALICE])).rejects.toThrow("guardian_only");
    const result = await h.as(MARIANA, "update items set data = '{\"status\":\"approved\"}' where id = $1", [MISSION]);
    expect(result.affectedRows).toBe(0);
  });

  it("não pontua quem não é criança do espaço", async () => {
    const outsider = (await h.db.query<{ id: string }>("select id from space_members where space_id = $1 and user_id = $2", [COUPLE, MARIANA])).rows[0]!.id;
    await expect(h.as(GABRIEL, "select approve_mission($1,$2)", [MISSION, outsider])).rejects.toThrow("child_not_found");
  });

  it("aprovação dá os pontos uma única vez", async () => {
    const first = await h.as<{ approve_mission: number }>(GABRIEL, "select approve_mission($1,$2)", [MISSION, ALICE]);
    const again = await h.as<{ approve_mission: number }>(GABRIEL, "select approve_mission($1,$2)", [MISSION, ALICE]);
    expect(first.rows[0]!.approve_mission).toBe(10);
    expect(again.rows[0]!.approve_mission).toBe(0);
  });

  it("respeita o teto diário de 30 pontos", async () => {
    const result = await h.as<{ approve_mission: number }>(GABRIEL, "select approve_mission($1,$2)", [BIG_MISSION, ALICE]);
    expect(result.rows[0]!.approve_mission).toBe(20);
  });

  it("não resgata mais do que o saldo", async () => {
    await expect(h.as(GABRIEL, "select redeem_reward($1,$2,31,'Sorvete')", [FAMILY, ALICE])).rejects.toThrow("insufficient_points");
  });
});

describe("saída do espaço", () => {
  it("o dono não sai antes de transferir a posse", async () => {
    await expect(h.as(GABRIEL, "select leave_space($1)", [COUPLE])).rejects.toThrow("owner_must_transfer_first");
  });

  it("ninguém sai do próprio espaço Pessoal", async () => {
    await expect(h.as(GABRIEL, "select leave_space($1)", [gabrielPersonal])).rejects.toThrow("cannot_leave_personal");
  });

  it("quem sai perde o acesso e os compartilhamentos são desligados", async () => {
    await h.as(MARIANA, "select leave_space($1)", [COUPLE]);
    expect(await count(MARIANA, "items where space_id = $1", [COUPLE])).toBe(0);
    expect(await count(GABRIEL, "space_shares where space_id = $1 and enabled", [COUPLE])).toBe(0);
  });
});
