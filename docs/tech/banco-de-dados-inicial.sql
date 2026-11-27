-- SUBSTITUÍDO: rascunho histórico, com falhas de segurança. Não execute.
-- A versão válida está em packages/db/supabase/migrations/.

-- Aurevo: esquema inicial (rascunho para revisão). Dinheiro em centavos.
create extension if not exists pgcrypto;

create type space_kind   as enum ('personal','couple','family','house','trip');
create type member_role  as enum ('owner','member','guardian','dependent');
create type item_kind    as enum ('task','habit','goal','list_item','bill','pet_care','kid_mission','summary','note');
create type visibility   as enum ('private','shared');
create type input_origin as enum ('web','text','audio','photo','whatsapp','import');
create type inbox_status as enum ('received','interpreted','confirmed','discarded');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table spaces (
  id uuid primary key default gen_random_uuid(),
  kind space_kind not null,
  name text not null,
  owner_id uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

-- Crianças são membros sem conta (user_id nulo).
create table space_members (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  user_id uuid references profiles(id),
  display_name text not null,
  role member_role not null,
  pin_hash text,
  guardian_consent_at timestamptz,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  unique (space_id, user_id)
);

create table invites (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  created_by uuid not null references profiles(id),
  code text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  revoked_at timestamptz
);

create table items (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null references profiles(id),
  kind item_kind not null,
  visibility visibility not null default 'private',
  title text not null,
  data jsonb not null default '{}',
  due_at timestamptz,
  done_at timestamptz,
  client_op_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on items (space_id, updated_at);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null references profiles(id),
  visibility visibility not null default 'private',
  amount_cents bigint not null,            -- negativo = saída
  occurred_on date not null,
  category text,
  account text,
  description text,
  split jsonb,                              -- {"with":"Giovanna","other_cents":6000}
  origin input_origin not null default 'web',
  client_op_id uuid unique,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table receivables (                  -- quem me deve
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id),
  debtor_name text not null,
  amount_cents bigint not null check (amount_cents > 0),
  reason text,
  settled_at timestamptz,
  created_at timestamptz not null default now()
);

create table point_ledger (                 -- razão de pontos do Modo Kids
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  member_id uuid not null references space_members(id),
  delta integer not null,
  reason text not null,
  approved_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table inbox (                        -- caixa de entrada (web, áudio, foto, WhatsApp via n8n)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  origin input_origin not null,
  payload jsonb not null,
  draft jsonb,
  status inbox_status not null default 'received',
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

-- Ajuda: pertence ao espaço? (security definer evita recursão de RLS)
create or replace function is_member(sp uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members
                 where space_id = sp and user_id = auth.uid() and left_at is null);
$$;

alter table profiles      enable row level security;
alter table spaces        enable row level security;
alter table space_members enable row level security;
alter table invites       enable row level security;
alter table items         enable row level security;
alter table transactions  enable row level security;
alter table receivables   enable row level security;
alter table point_ledger  enable row level security;
alter table inbox         enable row level security;

create policy profiles_self on profiles for all using (id = auth.uid()) with check (id = auth.uid());

create policy spaces_read   on spaces for select using (is_member(id) or owner_id = auth.uid());
create policy spaces_insert on spaces for insert with check (owner_id = auth.uid());

create policy members_read on space_members for select using (is_member(space_id));

create policy invites_owner on invites for all
  using (created_by = auth.uid()) with check (created_by = auth.uid());

-- Itens: o dono sempre vê; os outros só veem o que é 'shared'.
create policy items_read on items for select using (
  owner_id = auth.uid() or (visibility = 'shared' and is_member(space_id)));
create policy items_insert on items for insert with check (
  owner_id = auth.uid() and is_member(space_id));
create policy items_update on items for update using (
  owner_id = auth.uid() or (visibility = 'shared' and is_member(space_id)))
  with check (owner_id = auth.uid() or (visibility = 'shared' and is_member(space_id)));

create policy tx_read on transactions for select using (
  owner_id = auth.uid() or (visibility = 'shared' and is_member(space_id)));
create policy tx_write on transactions for insert with check (
  owner_id = auth.uid() and is_member(space_id));
create policy tx_update on transactions for update using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy recv_owner on receivables for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy points_read on point_ledger for select using (is_member(space_id));
-- Escrita de pontos só por função de aprovação (security definer), nunca direta.

create policy inbox_owner on inbox for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Pendente: accept_invite(code, shares jsonb) como função security definer:
-- valida validade/uso único/revogação, cria o vínculo e registra o que a pessoa escolheu compartilhar.
-- "Só o resumo": gerado como item kind='summary' em espaço compartilhado, derivado do dado privado.
