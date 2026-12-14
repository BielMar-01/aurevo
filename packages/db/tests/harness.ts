import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/** O mínimo do Supabase que as migrações usam: schema auth, auth.uid() e papéis. */
const SUPABASE_STUB = `
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb,
    created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
  $$;
  grant usage on schema auth, public to anon, authenticated;
  -- O pg_cron aparece como disponível no PGlite, mas o esquema não existe: as migrações agendam avisos.
  create schema if not exists cron;
  create or replace function cron.schedule(job text, schedule text, command text) returns bigint
    language sql as $$ select 1::bigint $$;
  create or replace function cron.unschedule(job text) returns boolean
    language sql as $$ select true $$;
  -- Reproduz os privilégios amplos que o Supabase concede por padrão,
  -- para os testes provarem que as migrações os removem.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`;

const MIGRATIONS = new URL("../supabase/migrations/", import.meta.url);

export async function createDatabase() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  }

  async function createUser(id: string, name: string) {
    await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [
      id,
      `${name.toLowerCase()}@t.dev`,
      JSON.stringify({ display_name: name }),
    ]);
  }

  /** Executa um comando como o usuário informado (ou anônimo), com a RLS ativa. */
  async function as<T = Record<string, unknown>>(
    userId: string | null,
    sql: string,
    params: unknown[] = [],
    /** O nível da sessão: aal2 é quem passou pela verificação em duas etapas. */
    aal: "aal1" | "aal2" = "aal1",
  ) {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId ?? ""]);
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: userId, aal })]);
    await db.exec(`set role ${userId ? "authenticated" : "anon"}`);
    try {
      return await db.query<T>(sql, params);
    } finally {
      await db.exec("reset role");
    }
  }

  return { db, createUser, as };
}
