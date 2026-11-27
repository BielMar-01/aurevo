-- Aurevo: esquema base e RLS. Dinheiro em centavos.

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
  settings jsonb not null default '{}',     -- {"daily_point_cap":30,"max_members":null}
  created_at timestamptz not null default now()
);
-- RN-001: um único espaço Pessoal por conta.
create unique index spaces_one_personal on spaces (owner_id) where kind = 'personal';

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
  unique (space_id, user_id),
  unique (space_id, id)
);

create table invites (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  created_by uuid not null references profiles(id),
  code text not null unique check (code = upper(code) and length(code) >= 8),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  used_by uuid references profiles(id),
  revoked_at timestamptz
);

create table space_shares (                 -- o que cada pessoa escolheu compartilhar no espaço
  space_id uuid not null references spaces(id) on delete cascade,
  user_id  uuid not null references profiles(id),
  key      text not null,                   -- 'house_bills','shopping','goals','personal_finance',...
  enabled  boolean not null default false,
  primary key (space_id, user_id, key)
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
create index on items (owner_id);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null references profiles(id),
  visibility visibility not null default 'private',
  amount_cents bigint not null,             -- negativo = saída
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
create index on transactions (space_id, occurred_on);
create index on transactions (owner_id);

create table receivables (                  -- quem me deve
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id),
  debtor_name text not null,
  amount_cents bigint not null check (amount_cents > 0),
  reason text,
  settled_at timestamptz,
  created_at timestamptz not null default now()
);
create index on receivables (owner_id);

create table point_ledger (                 -- razão de pontos do Modo Kids
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  member_id uuid not null,
  delta integer not null,
  reason text not null,
  approved_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  -- O membro precisa ser do mesmo espaço do lançamento.
  foreign key (space_id, member_id) references space_members (space_id, id)
);
create index on point_ledger (member_id, created_at);

create table inbox (                        -- caixa de entrada (web, áudio, foto, WhatsApp via n8n)
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  origin input_origin not null,
  payload jsonb not null,
  draft jsonb,
  status inbox_status not null default 'received',
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  -- Por usuário: a chave de uma pessoa não bloqueia nem revela a de outra.
  unique (user_id, idempotency_key)
);

-- ---------- Funções auxiliares (security definer evita recursão de RLS) ----------
create function is_member(sp uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members
                 where space_id = sp and user_id = auth.uid() and left_at is null);
$$;

create function is_guardian(sp uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members
                 where space_id = sp and user_id = auth.uid() and left_at is null
                   and role in ('owner','guardian'));
$$;

-- RN-020: só Dono ou Responsável convida. RN-001: o espaço Pessoal não recebe convites.
create function can_invite(sp uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_guardian(sp) and exists (select 1 from spaces where id = sp and kind <> 'personal');
$$;

-- ---------- Criação automática ----------
create function handle_new_space() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into space_members (space_id, user_id, display_name, role)
  select new.id, p.id, p.display_name, 'owner' from profiles p where p.id = new.owner_id;
  return new;
end $$;
create trigger on_space_created after insert on spaces
  for each row execute function handle_new_space();

-- RN-001: toda conta nasce com perfil e espaço Pessoal.
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  nm := coalesce(
    nullif(left(trim(new.raw_user_meta_data->>'display_name'), 80), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Você');
  insert into profiles (id, display_name) values (new.id, nm);
  insert into spaces (kind, name, owner_id) values ('personal', 'Pessoal', new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- Proteções que a RLS sozinha não expressa ----------
create function guard_item_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if new.owner_id <> old.owner_id or new.space_id <> old.space_id or new.kind <> old.kind then
    raise exception 'immutable_column';
  end if;
  -- RN-035: só o dono muda quem vê o item.
  if new.visibility <> old.visibility and uid is distinct from old.owner_id then
    raise exception 'only_owner_changes_visibility';
  end if;
  -- RN-034: excluir é só de quem criou ou do Dono do espaço.
  if new.deleted_at is distinct from old.deleted_at and uid is distinct from old.owner_id
     and not exists (select 1 from spaces where id = old.space_id and owner_id = uid) then
    raise exception 'only_owner_deletes';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger items_guard before update on items
  for each row execute function guard_item_update();

create function guard_transaction_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.owner_id <> old.owner_id or new.space_id <> old.space_id then
    raise exception 'immutable_column';
  end if;
  return new;
end $$;
create trigger transactions_guard before update on transactions
  for each row execute function guard_transaction_update();

-- ---------- Privilégios: parte do zero e concede só o necessário ----------
revoke all on profiles, spaces, space_members, invites, space_shares, items,
              transactions, receivables, point_ledger, inbox from anon, authenticated;

grant select, update (display_name) on profiles to authenticated;
grant select, insert (id, kind, name, owner_id) on spaces to authenticated;
-- pin_hash fica fora: nenhum membro lê o PIN de outro.
grant select (id, space_id, user_id, display_name, role, guardian_consent_at, joined_at, left_at)
  on space_members to authenticated;
grant select, insert (id, space_id, created_by, code), update (revoked_at) on invites to authenticated;
grant select, insert, update on space_shares, items, transactions, inbox to authenticated;
grant select, insert, update, delete on receivables to authenticated;
grant select on point_ledger to authenticated;

-- ---------- RLS ----------
alter table profiles      enable row level security;
alter table spaces        enable row level security;
alter table space_members enable row level security;
alter table invites       enable row level security;
alter table space_shares  enable row level security;
alter table items         enable row level security;
alter table transactions  enable row level security;
alter table receivables   enable row level security;
alter table point_ledger  enable row level security;
alter table inbox         enable row level security;

create policy profiles_read   on profiles for select using (id = auth.uid());
create policy profiles_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy spaces_read   on spaces for select using (is_member(id) or owner_id = auth.uid());
create policy spaces_insert on spaces for insert
  with check (owner_id = auth.uid() and kind <> 'personal');

create policy members_read on space_members for select using (is_member(space_id));

create policy invites_read on invites for select
  using (created_by = auth.uid() and can_invite(space_id));
create policy invites_insert on invites for insert
  with check (created_by = auth.uid() and can_invite(space_id));
create policy invites_revoke on invites for update
  using (created_by = auth.uid() and can_invite(space_id))
  with check (created_by = auth.uid() and can_invite(space_id));

create policy shares_read   on space_shares for select using (is_member(space_id));
create policy shares_insert on space_shares for insert
  with check (user_id = auth.uid() and is_member(space_id));
create policy shares_update on space_shares for update
  using (user_id = auth.uid() and is_member(space_id))
  with check (user_id = auth.uid() and is_member(space_id));

-- Itens: o dono sempre vê; os outros só veem o que é 'shared'.
-- Missões Kids são escritas apenas por responsável.
create policy items_read on items for select using (
  owner_id = auth.uid() or (visibility = 'shared' and is_member(space_id)));
create policy items_insert on items for insert with check (
  owner_id = auth.uid() and is_member(space_id)
  and (kind <> 'kid_mission' or is_guardian(space_id)));
create policy items_update on items for update
  using (
    is_member(space_id) and (owner_id = auth.uid() or visibility = 'shared')
    and (kind <> 'kid_mission' or is_guardian(space_id)))
  with check (is_member(space_id) and (owner_id = auth.uid() or visibility = 'shared'));

create policy tx_read on transactions for select using (
  owner_id = auth.uid() or (visibility = 'shared' and is_member(space_id)));
create policy tx_insert on transactions for insert with check (
  owner_id = auth.uid() and is_member(space_id));
create policy tx_update on transactions for update
  using (owner_id = auth.uid() and is_member(space_id))
  with check (owner_id = auth.uid() and is_member(space_id));

create policy recv_owner on receivables for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy points_read on point_ledger for select using (is_member(space_id));
-- Escrita de pontos só por função de aprovação (security definer), nunca direta.

create policy inbox_owner on inbox for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
