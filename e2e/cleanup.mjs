import { admin } from "./test-users.mjs";

const TEST_EMAIL = "teste-e2e-%@example.com";

/** Apaga somente o que pertence às contas de teste informadas. */
export async function cleanup(db, users, pattern = TEST_EMAIL) {
  const ids = users.map((u) => u.id);
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  // Trava: nunca mexe numa conta fora do padrão de teste.
  const real = await rows("select 1 from auth.users where id = any($1) and email not like $2", [ids, pattern]);
  if (real.length) throw new Error("limpeza recusada: há conta que não é de teste");

  const testSpaces = (
    await rows(
      "select space_id from space_members where user_id = any($1) union select id from spaces where owner_id = any($1)",
      [ids],
    )
  ).map((r) => r.space_id);
  // Um espaço só sai se não houver ninguém de fora do teste nele.
  const removable = (
    await rows(
      `select id from spaces s where id = any($1) and not exists (
         select 1 from space_members m join auth.users u on u.id = m.user_id
         where m.space_id = s.id and not (u.id = any($2)))`,
      [testSpaces, ids],
    )
  ).map((r) => r.id);

  await db.query("delete from couple_settlements where from_user = any($1) or to_user = any($1)", [ids]);
  await db.query("delete from point_ledger where space_id = any($1)", [removable]);
  await db.query("update receivables set source_transaction_id = null where owner_id = any($1)", [ids]);
  for (const table of ["transactions", "receivables", "accounts", "items"]) {
    await db.query(`delete from ${table} where owner_id = any($1)`, [ids]);
  }
  for (const table of ["habit_checks", "inbox", "space_shares"]) {
    await db.query(`delete from ${table} where user_id = any($1)`, [ids]);
  }
  await db.query("delete from items where space_id = any($1)", [removable]);
  await db.query("delete from spaces where id = any($1)", [removable]);
  for (const user of users) {
    if ((await rows("select 1 from auth.users where id = $1", [user.id])).length) {
      const res = await admin(`users/${user.id}`, { method: "DELETE" });
      if (!res.ok) console.log("não removeu usuário de teste", res.status);
    }
  }
  console.table(
    await rows(`select (select count(*)::int from auth.users) usuarios,
      (select count(*)::int from auth.users where email like 'teste-e2e-%') de_teste,
      (select count(*)::int from spaces) espacos,
      (select count(*)::int from space_members) membros,
      (select count(*)::int from items) itens,
      (select count(*)::int from lists) listas,
      (select count(*)::int from transactions) lancamentos,
      (select count(*)::int from accounts) contas,
      (select count(*)::int from goals) metas,
      (select count(*)::int from rewards) recompensas,
      (select count(*)::int from point_ledger) pontos,
      (select count(*)::int from mission_checks) marcacoes,
      (select count(*)::int from kids_pins) pins`),
  );
}
