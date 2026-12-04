// Apaga só contas teste-e2e-…@example.com que sobraram de uma execução interrompida.
import pg from "pg";
import { cleanup } from "./cleanup.mjs";
const db = new pg.Client({ host: process.env.PGHOST, port: 5432, database: "postgres", user: process.env.PGUSER, password: process.env.PGPASSWORD, ssl: { rejectUnauthorized: false } });
await db.connect();
try {
  const users = (await db.query("select id from auth.users where email like 'teste-e2e-%@example.com'")).rows;
  console.log("sobras de teste:", users.length);
  if (users.length) await cleanup(db, users);
  console.log((await db.query("select count(*)::int usuarios, count(*) filter (where email like 'teste-e2e-%')::int de_teste from auth.users")).rows);
} finally { await db.end(); }
