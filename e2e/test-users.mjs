// Usuários temporários criados direto no banco (sem a chave secreta da API).
import pg from "pg";

const TEST_EMAIL = "teste-e2e-%@example.com";

async function withDb(run) {
  const client = new pg.Client({
    host: process.env.PGHOST, port: 5432, database: "postgres",
    user: process.env.PGUSER, password: process.env.PGPASSWORD,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/** Mesma forma de uso da API administrativa: admin("users", ...) e admin(`users/${id}`, ...). */
export async function admin(path, init) {
  if (init.method === "POST" && path === "users") {
    const { email, password, user_metadata } = JSON.parse(init.body);
    if (!/^teste-e2e-[0-9a-f]+@example\.com$/.test(email)) throw new Error("e-mail fora do padrão de teste");
    const id = await withDb(async (db) => {
      await db.query("begin");
      const { rows } = await db.query(
        `insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
           raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
           confirmation_token, recovery_token, email_change, email_change_token_new)
         values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
           $1, extensions.crypt($2, extensions.gen_salt('bf')), now(),
           '{"provider":"email","providers":["email"]}', $3, now(), now(), '', '', '', '')
         returning id`,
        [email, password, JSON.stringify(user_metadata)],
      );
      const userId = rows[0].id;
      await db.query(
        `insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
         values (gen_random_uuid(), $1::uuid, $1::text, 'email', jsonb_build_object('sub', $1::text, 'email', $2::text), now(), now(), now())`,
        [userId, email],
      );
      await db.query("commit");
      return userId;
    });
    return { ok: true, status: 200, json: async () => ({ id }) };
  }
  if (init.method === "DELETE") {
    const id = path.split("/")[1];
    const removed = await withDb((db) =>
      db.query("delete from auth.users where id = $1 and email like $2", [id, TEST_EMAIL]),
    );
    return { ok: removed.rowCount === 1, status: removed.rowCount === 1 ? 200 : 404 };
  }
  throw new Error(`operação não prevista: ${path}`);
}
