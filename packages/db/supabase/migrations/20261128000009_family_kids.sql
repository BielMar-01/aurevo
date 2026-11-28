-- Aurevo: espaço de Família e Modo Kids.

-- ---------- Convites com papel ----------
alter table invites add column role member_role not null default 'member'
  check (role in ('member','guardian'));

create function family_of(p_user uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select s.id from spaces s join space_members m on m.space_id = s.id
   where s.kind = 'family' and m.user_id = p_user and m.left_at is null
   limit 1;
$$;

create function create_family_space() returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); sp uuid;
begin
  perform 1 from profiles where id = uid for update;     -- dois toques não criam dois
  sp := family_of(uid);
  if sp is null then
    insert into spaces (kind, name, owner_id) values ('family', 'Família', uid) returning id into sp;
  end if;
  return sp;
end $$;

drop function create_invite(uuid);
create function create_invite(p_space uuid, p_role member_role default 'member') returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  sp spaces%rowtype;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid());
  new_code text := '';
  i int;
begin
  select * into sp from spaces where id = p_space and kind in ('couple','family') for update;
  if not found or not can_invite(p_space) then raise exception 'cannot_invite'; end if;
  if sp.kind = 'couple' then
    if p_role is distinct from 'member' then raise exception 'cannot_invite'; end if;
    if partner_in(p_space, uid) is not null then raise exception 'space_full'; end if;
  elsif p_role is null or p_role not in ('member','guardian')
        -- Só o Dono dá o papel de Responsável.
        or (p_role = 'guardian' and sp.owner_id <> uid) then
    raise exception 'cannot_invite';
  end if;
  -- Os 8 últimos bytes do UUID v4: 5 bits de cada um (o primeiro tem 2 bits fixos).
  for i in 8..15 loop
    new_code := new_code || substr(alphabet,
      1 + ((get_byte(bytes, i) # (get_byte(bytes, i - 8))) & 31), 1);
  end loop;
  new_code := 'AUR-' || new_code;
  -- Um convite aberto por papel: gerar outro cancela o anterior.
  update invites set revoked_at = now()
   where space_id = p_space and role = p_role and used_at is null and revoked_at is null;
  insert into invites (space_id, created_by, code, role) values (p_space, uid, new_code, p_role);
  return new_code;
end $$;

drop function preview_invite(text);
create function preview_invite(p_code text)
returns table (space_kind space_kind, inviter_name text, expires_at timestamptz, invite_role member_role)
language sql stable security definer set search_path = public as $$
  select s.kind, p.display_name, i.expires_at, i.role
  from invites i join spaces s on s.id = i.space_id join profiles p on p.id = i.created_by
  where i.code = upper(p_code) and i.used_at is null and i.revoked_at is null and i.expires_at > now();
$$;

create or replace function accept_invite(p_code text, p_shares jsonb default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  inv invites%rowtype;
  sp  spaces%rowtype;
  nm  text;
  k   text;
  cap int;
  current_space uuid;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select display_name into nm from profiles where id = uid for update;
  select * into inv from invites where code = upper(p_code) for update;
  if not found then raise exception 'invite_invalid'; end if;
  if inv.revoked_at is not null or inv.used_at is not null or inv.expires_at <= now() then
    raise exception 'invite_unavailable';
  end if;
  -- Trava o espaço para dois aceites simultâneos não furarem o limite.
  select * into sp from spaces where id = inv.space_id for update;
  -- Quem convidou precisa continuar podendo convidar, inclusive o papel oferecido.
  if sp.kind = 'personal' or not exists (
       select 1 from space_members where space_id = sp.id and user_id = inv.created_by
         and left_at is null and role in ('owner','guardian'))
     or (sp.kind = 'family' and inv.role = 'guardian' and sp.owner_id <> inv.created_by) then
    raise exception 'invite_unavailable';
  end if;
  if exists (select 1 from space_members
              where space_id = sp.id and user_id = uid and left_at is null) then
    raise exception 'already_member';
  end if;
  cap := coalesce((sp.settings->>'max_members')::int, case when sp.kind = 'couple' then 2 end);
  if cap is not null and (select count(*) from space_members
                          where space_id = sp.id and left_at is null and user_id is not null) >= cap then
    raise exception 'space_full';
  end if;
  if sp.kind in ('couple','family') then
    current_space := case sp.kind when 'couple' then couple_of(uid) else family_of(uid) end;
    if current_space is not null then
      -- Um espaço criado e ainda vazio é descartado; com gente ou conteúdo, é preciso sair antes.
      if partner_in(current_space, uid) is not null
         or exists (select 1 from items where space_id = current_space and deleted_at is null)
         or exists (select 1 from space_members where space_id = current_space and role = 'dependent') then
        raise exception '%', case sp.kind when 'couple' then 'already_in_couple' else 'already_in_family' end;
      end if;
      delete from spaces where id = current_space;
    end if;
  end if;
  -- Quem volta entra com o papel do convite: o antigo não é recuperado.
  insert into space_members (space_id, user_id, display_name, role)
  values (sp.id, uid, coalesce(nm, 'Membro'), inv.role)
  on conflict (space_id, user_id) do update
    set left_at = null, role = excluded.role, joined_at = now();
  for k in select jsonb_object_keys(coalesce(p_shares, '{}')) loop
    insert into space_shares (space_id, user_id, key, enabled)
    values (sp.id, uid, k, coalesce((p_shares->>k)::boolean, false))
    on conflict (space_id, user_id, key) do update set enabled = excluded.enabled;
  end loop;
  update invites set used_at = now(), used_by = uid where id = inv.id;
  return sp.id;
end $$;

-- Quem fica assume: primeiro um Responsável, depois quem está há mais tempo.
create or replace function remove_from_space(p_space uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare successor uuid;
begin
  perform 1 from spaces where id = p_space for update;
  select user_id into successor from space_members
   where space_id = p_space and left_at is null and user_id is not null and user_id <> p_user
   order by (role = 'guardian') desc, joined_at
   limit 1;
  if successor is null then
    delete from spaces where id = p_space;   -- sem nenhum adulto, nada fica
    return;
  end if;
  if exists (select 1 from spaces where id = p_space and owner_id = p_user) then
    update spaces set owner_id = successor where id = p_space;
    update space_members set role = 'owner' where space_id = p_space and user_id = successor;
  end if;
  update space_members set left_at = now(), role = 'member'
   where space_id = p_space and user_id = p_user;
  update space_shares set enabled = false where space_id = p_space and user_id = p_user;
  update invites set revoked_at = now()
   where space_id = p_space and created_by = p_user and used_at is null and revoked_at is null;
end $$;

create function leave_family(p_space uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  if not exists (select 1 from spaces s join space_members m on m.space_id = s.id
                  where s.id = p_space and s.kind = 'family'
                    and m.user_id = uid and m.left_at is null) then
    raise exception 'not_a_member';
  end if;
  perform remove_from_space(p_space, uid);
end $$;

-- O Dono tira um adulto da Família. Crianças saem por remove_child.
create function remove_family_member(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); m space_members%rowtype;
begin
  select sm.* into m from space_members sm join spaces s on s.id = sm.space_id
   where sm.id = p_member and s.kind = 'family' and s.owner_id = uid
     and sm.user_id is not null and sm.user_id <> uid and sm.left_at is null;
  if not found then raise exception 'cannot_remove'; end if;
  perform remove_from_space(m.space_id, m.user_id);
end $$;

-- A antiga saída genérica permitiria ao Dono abandonar um espaço com crianças.
revoke execute on function leave_space from authenticated;

-- Muda um item entre "Só você", Casal e Família. Só quem criou.
create function move_item_to(p_item uuid, p_to text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); item items%rowtype; target uuid;
begin
  select * into item from items
   where id = p_item and owner_id = uid and kind in ('task','list_item') and deleted_at is null
     and is_member(space_id)
     for update;
  if not found then return false; end if;
  target := case p_to when 'personal' then personal_space_of(uid)
                      when 'couple' then couple_of(uid)
                      when 'family' then family_of(uid) end;
  if target is null then return false; end if;
  perform set_config('aurevo.moving', item.id::text, true);
  update items set space_id = target,
                   visibility = (case when p_to = 'personal' then 'private' else 'shared' end)::visibility
   where id = item.id;
  perform set_config('aurevo.moving', '', true);
  return true;
end $$;

-- ---------- Modo Kids ----------
alter table space_members
  add column consent_by uuid references profiles(id) on delete set null;
grant select (consent_by) on space_members to authenticated;

-- Missões só são escritas pelas funções abaixo.
drop policy items_insert on items;
create policy items_insert on items for insert with check (
  owner_id = auth.uid() and is_member(space_id) and kind <> 'kid_mission');
drop policy items_update on items;
create policy items_update on items for update
  using (is_member(space_id) and (owner_id = auth.uid() or visibility = 'shared')
         and kind <> 'kid_mission')
  with check (is_member(space_id) and (owner_id = auth.uid() or visibility = 'shared'));

create table mission_checks (          -- um registro por missão e período (RN-089)
  mission_id uuid not null references items(id) on delete cascade,
  period date not null,
  status text not null check (status in ('pending','approved','returned')),
  granted integer not null default 0 check (granted >= 0),
  note text check (length(note) <= 200),
  submitted_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references profiles(id) on delete set null,
  primary key (mission_id, period)
);

create table rewards (                 -- loja de recompensas
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 80),
  cost integer not null check (cost between 1 and 10000),
  -- Recompensa em dinheiro: só registra um crédito. A Aurevo não paga nada.
  money_cents bigint not null default 0 check (money_cents between 0 and 100000000),
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index on rewards (space_id);

alter table point_ledger
  add column money_cents bigint not null default 0 check (money_cents >= 0),
  add column paid_at timestamptz,
  add column op_id uuid unique;

create table kids_pins (               -- ninguém lê: só as funções
  user_id uuid primary key references profiles(id) on delete cascade,
  salt text not null,
  hash text not null,
  failed integer not null default 0,
  locked_until timestamptz
);

revoke all on mission_checks, rewards, kids_pins from anon, authenticated;
grant select on mission_checks to authenticated;
grant select, insert (space_id, title, cost, money_cents), update (deleted_at) on rewards to authenticated;
alter table mission_checks enable row level security;
alter table rewards        enable row level security;
alter table kids_pins      enable row level security;
-- Vê o registro quem vê a missão.
create policy checks_read on mission_checks for select using (
  exists (select 1 from items i where i.id = mission_id));
create policy rewards_read on rewards for select using (is_member(space_id));
create policy rewards_insert on rewards for insert with check (is_guardian(space_id));
create policy rewards_update on rewards for update
  using (is_guardian(space_id)) with check (is_guardian(space_id));

-- Interna: a criança, travada, de uma Família em que quem chama é Responsável.
create function require_child(p_member uuid) returns space_members
language plpgsql security definer set search_path = public as $$
declare child space_members%rowtype;
begin
  perform require_user();
  select m.* into child from space_members m join spaces s on s.id = m.space_id
   where m.id = p_member and m.role = 'dependent' and m.left_at is null and s.kind = 'family'
     for update of m;
  if not found or not is_guardian(child.space_id) then raise exception 'child_not_found'; end if;
  return child;
end $$;

-- RN-081: sem consentimento, não há perfil. Só o nome é guardado (RN-121).
create function add_child(p_space uuid, p_name text, p_consent boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); new_id uuid; child_name text := trim(p_name);
begin
  perform 1 from spaces where id = p_space and kind = 'family' for update;
  if not found or not is_guardian(p_space) then raise exception 'guardian_only'; end if;
  if p_consent is distinct from true then raise exception 'consent_required'; end if;
  if child_name is null or length(child_name) not between 1 and 40 then
    raise exception 'invalid_name';
  end if;
  if (select count(*) from space_members
       where space_id = p_space and role = 'dependent' and left_at is null) >= 12 then
    raise exception 'too_many_children';
  end if;
  insert into space_members (space_id, display_name, role, guardian_consent_at, consent_by)
  values (p_space, child_name, 'dependent', now(), uid) returning id into new_id;
  return new_id;
end $$;

-- Apaga de verdade tudo o que é da criança.
create function remove_child(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare child space_members;
begin
  child := require_child(p_member);
  delete from items where space_id = child.space_id and kind = 'kid_mission'
     and data->>'member_id' = child.id::text;
  delete from point_ledger where member_id = child.id;
  delete from space_members where id = child.id;
end $$;

-- RN-082: obrigação não vale pontos; extra vale.
create function create_mission(
  p_op uuid, p_member uuid, p_title text, p_points int, p_recurrence text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); child space_members; new_id uuid; title text := trim(p_title);
begin
  child := require_child(p_member);
  select id into new_id from items where client_op_id = p_op and owner_id = uid;
  if found then return new_id; end if;
  if title is null or length(title) not between 1 and 80 then raise exception 'invalid_name'; end if;
  if p_points is null or p_points not between 0 and 100 then raise exception 'invalid_points'; end if;
  if p_recurrence is null or p_recurrence not in ('daily','weekly','once') then
    raise exception 'invalid_recurrence';
  end if;
  insert into items (space_id, owner_id, kind, visibility, title, data, client_op_id)
  values (child.space_id, uid, 'kid_mission', 'shared', title,
          jsonb_build_object('member_id', child.id, 'points', p_points,
                             'obligation', p_points = 0, 'recurrence', p_recurrence),
          p_op)
  returning id into new_id;
  return new_id;
end $$;

drop function approve_mission(uuid, uuid);
drop function reject_mission(uuid, text);
drop function redeem_reward(uuid, uuid, int, text, bigint);

-- Interna: a missão de uma criança sob responsabilidade de quem chama.
create function require_mission(p_mission uuid, out mission items, out child space_members)
language plpgsql security definer set search_path = public as $$
begin
  select * into mission from items
   where id = p_mission and kind = 'kid_mission' and deleted_at is null;
  if not found then raise exception 'mission_not_found'; end if;
  if not is_guardian(mission.space_id) then raise exception 'guardian_only'; end if;
  child := require_child((mission.data->>'member_id')::uuid);
end $$;

-- O período em que a missão vale: o dia, a semana (segunda-feira) ou um só para sempre.
create function mission_period(p_recurrence text, p_day date) returns date
language sql immutable set search_path = public as $$
  select case p_recurrence
           when 'daily' then p_day
           when 'weekly' then date_trunc('week', p_day)::date
           else date '2000-01-01' end;
$$;

create function delete_mission(p_mission uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_mission(p_mission);
  delete from items where id = p_mission;    -- os pontos já dados ficam no razão
end $$;

-- A criança diz que fez (na sessão do responsável, RN-080). Marcar de novo não muda nada.
create function submit_mission(p_mission uuid, p_done boolean) returns void
language plpgsql security definer set search_path = public as $$
declare m record; current_period date;
begin
  m := require_mission(p_mission);
  current_period := mission_period((m.mission).data->>'recurrence',
                                   (now() at time zone 'America/Sao_Paulo')::date);
  if p_done then
    insert into mission_checks (mission_id, period, status)
    values (p_mission, current_period, 'pending')
    on conflict (mission_id, period) do update
      set status = 'pending', note = null, submitted_at = now()
      where mission_checks.status = 'returned';
  else
    delete from mission_checks
     where mission_id = p_mission and period = current_period and status = 'pending';
  end if;
end $$;

-- RN-084 e RN-085: aprovar é de Responsável, não duplica e respeita o teto do dia.
create function approve_mission(p_mission uuid, p_period date) returns integer
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  m record; mission items; child space_members; entry mission_checks%rowtype;
  cap int; used int; points int; given int;
begin
  m := require_mission(p_mission);       -- trava a criança: o teto não estoura
  mission := m.mission; child := m.child;
  select * into entry from mission_checks
   where mission_id = p_mission and period = p_period for update;
  if not found or entry.status = 'returned' then raise exception 'mission_not_pending'; end if;
  if entry.status = 'approved' then return 0; end if;
  points := coalesce((mission.data->>'points')::int, 0);
  select coalesce((settings->>'daily_point_cap')::int, 30) into cap
    from spaces where id = mission.space_id;
  select coalesce(sum(delta), 0) into used from point_ledger
   where member_id = child.id and delta > 0
     and (created_at at time zone 'America/Sao_Paulo')::date
         = (now() at time zone 'America/Sao_Paulo')::date;
  given := greatest(0, least(points, cap - used));
  update mission_checks set status = 'approved', granted = given, decided_at = now(), decided_by = uid
   where mission_id = p_mission and period = p_period;
  if given > 0 then
    insert into point_ledger (space_id, member_id, delta, reason, approved_by)
    values (mission.space_id, child.id, given, 'Missão: ' || mission.title, uid);
  end if;
  return given;
end $$;

-- Volta para "a fazer", com um recado gentil e sem punição (RN-083).
create function return_mission(p_mission uuid, p_period date, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_mission(p_mission);
  update mission_checks
     set status = 'returned', note = left(nullif(trim(p_note), ''), 200),
         decided_at = now(), decided_by = auth.uid()
   where mission_id = p_mission and period = p_period and status = 'pending';
  if not found then raise exception 'mission_not_pending'; end if;
end $$;

-- RN-087: troca confirmada por Responsável, com saldo suficiente e uma vez só.
create function redeem_reward(p_op uuid, p_member uuid, p_reward uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); child space_members; reward rewards%rowtype; balance int;
begin
  child := require_child(p_member);
  if p_op is null then raise exception 'operation_required'; end if;
  if exists (select 1 from point_ledger where op_id = p_op and member_id = child.id) then return; end if;
  select * into reward from rewards
   where id = p_reward and space_id = child.space_id and deleted_at is null;
  if not found then raise exception 'reward_not_found'; end if;
  select coalesce(sum(delta), 0) into balance from point_ledger where member_id = child.id;
  if balance < reward.cost then raise exception 'insufficient_points'; end if;
  insert into point_ledger (space_id, member_id, delta, reason, approved_by, money_cents, op_id)
  values (child.space_id, child.id, -reward.cost, reward.title, uid, reward.money_cents, p_op);
end $$;

-- O pagamento é feito por fora; aqui só se anota que foi.
create function mark_credit_paid(p_entry uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_user();
  update point_ledger set paid_at = now()
   where id = p_entry and money_cents > 0 and paid_at is null and is_guardian(space_id);
  if not found then raise exception 'credit_not_found'; end if;
end $$;

-- ---------- PIN para sair do modo criança (RN-080) ----------
create function pin_hash_of(p_salt text, p_pin text) returns text
language sql immutable set search_path = public as $$
  select encode(sha256(convert_to(p_salt || p_pin, 'UTF8')), 'hex');
$$;

create function set_kids_pin(p_pin text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); new_salt text := gen_random_uuid()::text;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then raise exception 'invalid_pin'; end if;
  insert into kids_pins (user_id, salt, hash) values (uid, new_salt, pin_hash_of(new_salt, p_pin))
  on conflict (user_id) do update
    set salt = excluded.salt, hash = excluded.hash, failed = 0, locked_until = null;
end $$;

create function has_kids_pin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from kids_pins where user_id = auth.uid());
$$;

-- Devolve o resultado em vez de lançar erro: um erro desfaria a contagem das tentativas.
create function check_kids_pin(p_pin text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); p kids_pins%rowtype;
begin
  select * into p from kids_pins where user_id = uid for update;
  if not found then return 'no_pin'; end if;
  if p.locked_until > now() then return 'locked'; end if;
  if pin_hash_of(p.salt, coalesce(p_pin, '')) = p.hash then
    update kids_pins set failed = 0, locked_until = null where user_id = uid;
    return 'ok';
  end if;
  if p.failed + 1 >= 5 then
    update kids_pins set failed = 0, locked_until = now() + interval '15 minutes' where user_id = uid;
    return 'locked';
  end if;
  update kids_pins set failed = failed + 1 where user_id = uid;
  return 'wrong';
end $$;

-- ---------- Excluir a conta: as missões ficam para os outros responsáveis ----------
create or replace function delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); sp uuid;
begin
  perform set_config('aurevo.erasing', 'on', true);

  -- Sai dos espaços compartilhados: quem fica assume; espaço sem nenhum adulto é apagado.
  for sp in
    select s.id from spaces s
     where s.kind <> 'personal' and (s.owner_id = uid or exists (
             select 1 from space_members m
              where m.space_id = s.id and m.user_id = uid and m.left_at is null))
  loop
    perform remove_from_space(sp, uid);
  end loop;

  -- Dinheiro é pessoal: some inteiro, inclusive o que estava marcado como do casal.
  delete from couple_settlements where from_user = uid or to_user = uid;
  update receivables set source_transaction_id = null where owner_id = uid;
  delete from transactions where owner_id = uid;
  delete from receivables where owner_id = uid;
  delete from accounts where owner_id = uid;
  delete from inbox where user_id = uid;

  -- O que foi compartilhado fica no espaço, sem autor.
  update items i set owner_id = null
   where i.owner_id = uid and i.visibility = 'shared' and i.deleted_at is null
     and i.kind in ('task','list_item','kid_mission')
     and exists (select 1 from spaces s where s.id = i.space_id and s.kind <> 'personal');
  delete from items where owner_id = uid;
  delete from habit_checks where user_id = uid;

  delete from space_shares where user_id = uid;
  delete from invites where created_by = uid;
  update invites set used_by = null where used_by = uid;
  update point_ledger set approved_by = null where approved_by = uid;
  delete from spaces where owner_id = uid;                  -- o Pessoal
  update space_members
     set user_id = null, display_name = 'Ex-membro', pin_hash = null,
         left_at = coalesce(left_at, now())
   where user_id = uid;

  delete from auth.users where id = uid;                    -- leva o perfil junto
end $$;

-- ---------- Privilégios das funções ----------
revoke all on function family_of, require_child, require_mission, mission_period, pin_hash_of
  from public, anon, authenticated;
revoke all on function create_family_space, create_invite, preview_invite, leave_family,
  remove_family_member, move_item_to, add_child, remove_child, create_mission, delete_mission,
  submit_mission, approve_mission, return_mission, redeem_reward, mark_credit_paid,
  set_kids_pin, has_kids_pin, check_kids_pin
  from public, anon;
grant execute on function create_family_space, create_invite, preview_invite, leave_family,
  remove_family_member, move_item_to, add_child, remove_child, create_mission, delete_mission,
  submit_mission, approve_mission, return_mission, redeem_reward, mark_credit_paid,
  set_kids_pin, has_kids_pin, check_kids_pin
  to authenticated;
