-- Aurevo: o que faltava na Família e no Modo Kids. Contas e metas da Família, papéis e posse,
-- teto e edição de missões, marcação sem internet e o aparelho da própria criança.

-- ---------- Dinheiro da Família ----------
-- Contas a pagar e metas podem ir para o Casal ou para a Família. O valor padrão mantém
-- funcionando quem ainda chama com dois parâmetros.
drop function share_bill(uuid, boolean);
create function share_bill(p_bill uuid, p_shared boolean, p_kind space_kind default 'couple')
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); bill items%rowtype; target uuid;
begin
  select * into bill from items
   where id = p_bill and owner_id = uid and kind = 'bill' and deleted_at is null and done_at is null
     and is_member(space_id) for update;
  if not found or p_shared is null or bill.data ? 'income' then return false; end if;
  target := case when not p_shared then personal_space_of(uid)
                 when p_kind = 'couple' then couple_of(uid)
                 when p_kind = 'family' then family_of(uid) end;
  if target is null then return false; end if;
  if target = bill.space_id then return true; end if;
  -- De um espaço compartilhado para outro, não direto: antes volta a ser só da pessoa.
  if p_shared and bill.visibility = 'shared' then return false; end if;
  perform set_config('aurevo.moving', bill.id::text, true);
  update items set space_id = target,
         visibility = (case when p_shared then 'shared' else 'private' end)::visibility,
         data = case when p_shared then data || jsonb_build_object('payer', uid::text) else data - 'payer' end
   where id = bill.id;
  perform set_config('aurevo.moving', '', true);
  return true;
end $$;

drop function share_goal(uuid, boolean);
create function share_goal(p_goal uuid, p_shared boolean, p_kind space_kind default 'couple')
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); g goals%rowtype; target uuid;
begin
  select * into g from goals where id = p_goal and owner_id = uid for update;
  if not found or p_shared is null then raise exception 'goal_not_found'; end if;
  if p_shared then
    if g.space_id is not null then return; end if;
    target := case p_kind when 'couple' then couple_of(uid) when 'family' then family_of(uid) end;
    if target is null then raise exception 'no_partner'; end if;
    update goals set space_id = target, monthly_cents = 0 where id = g.id;
    insert into goal_plans (goal_id, user_id, monthly_cents) values (g.id, uid, g.monthly_cents)
    on conflict (goal_id, user_id) do update set monthly_cents = excluded.monthly_cents;
  else
    if g.space_id is null then return; end if;
    if exists (select 1 from goal_contributions where goal_id = g.id and owner_id <> uid) then
      raise exception 'goal_has_others';
    end if;
    update goals set space_id = null, monthly_cents = coalesce(
      (select monthly_cents from goal_plans where goal_id = g.id and user_id = uid), 0)
     where id = g.id;
    delete from goal_plans where goal_id = g.id;
  end if;
end $$;

-- Antes de um espaço ser apagado, o que é de quem está saindo volta a ser só dessa pessoa.
create function keep_own_money() returns trigger
language plpgsql security definer set search_path = public as $$
declare bill record;
begin
  update goals g set space_id = null, monthly_cents = coalesce(
      (select monthly_cents from goal_plans p where p.goal_id = g.id and p.user_id = g.owner_id), 0)
   where g.space_id = old.id;
  delete from goal_plans p using goals g
   where g.id = p.goal_id and g.space_id is null and g.owner_id = p.user_id;
  for bill in
    select id, owner_id from items
     where space_id = old.id and kind = 'bill' and deleted_at is null and owner_id = auth.uid()
  loop
    perform set_config('aurevo.moving', bill.id::text, true);
    update items set space_id = personal_space_of(bill.owner_id), visibility = 'private',
                     data = data - 'payer'
     where id = bill.id;
  end loop;
  perform set_config('aurevo.moving', '', true);
  return old;
end $$;
create trigger spaces_keep_own_money before delete on spaces
  for each row when (old.kind in ('couple','family')) execute function keep_own_money();

-- ---------- Papéis e posse (RN-011 e RN-013) ----------
create function require_family_member(p_member uuid, p_owner uuid) returns space_members
language plpgsql security definer set search_path = public as $$
declare m space_members%rowtype; space uuid;
begin
  select sm.space_id into space from space_members sm where sm.id = p_member;
  perform 1 from spaces where id = space and kind = 'family' and owner_id = p_owner for update;
  if not found then raise exception 'owner_only'; end if;
  select * into m from space_members
   where id = p_member and user_id is not null and user_id <> p_owner and left_at is null
     for update;
  if not found then raise exception 'member_not_found'; end if;
  return m;
end $$;

create function set_family_role(p_member uuid, p_role member_role) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); m space_members;
begin
  m := require_family_member(p_member, uid);
  if p_role is null or p_role not in ('member','guardian') then raise exception 'invalid_role'; end if;
  update space_members set role = p_role where id = m.id;
  if p_role = 'member' then
    update invites set revoked_at = now()
     where space_id = m.space_id and created_by = m.user_id and used_at is null and revoked_at is null;
    delete from kids_pairing_codes c using space_members child
     where child.id = c.member_id and child.space_id = m.space_id and c.created_by = m.user_id;
  end if;
end $$;

create function transfer_family_ownership(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); m space_members;
begin
  m := require_family_member(p_member, uid);
  update spaces set owner_id = m.user_id where id = m.space_id;
  update space_members set role = 'owner' where id = m.id;
  update space_members set role = 'guardian' where space_id = m.space_id and user_id = uid;
  -- Convite de Responsável só vale vindo do Dono.
  update invites set revoked_at = now()
   where space_id = m.space_id and created_by = uid and role = 'guardian'
     and used_at is null and revoked_at is null;
end $$;

-- ---------- Teto diário e edição de missões ----------
create function set_daily_point_cap(p_space uuid, p_cap int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_user();
  perform 1 from spaces where id = p_space and kind = 'family' for update;
  if not found or not is_guardian(p_space) then raise exception 'guardian_only'; end if;
  if p_cap is null or p_cap not between 1 and 500 then raise exception 'invalid_cap'; end if;
  update spaces set settings = jsonb_set(settings, '{daily_point_cap}', to_jsonb(p_cap))
   where id = p_space;
end $$;

create function update_mission(p_mission uuid, p_title text, p_points int, p_recurrence text)
returns void language plpgsql security definer set search_path = public as $$
declare
  m record; mission items; new_title text := trim(p_title); today date;
  before_period date; after_period date;
begin
  m := require_mission(p_mission);
  mission := m.mission;
  if new_title is null or length(new_title) not between 1 and 80 then
    raise exception 'invalid_name';
  end if;
  if p_points is null or p_points not between 0 and 100 then raise exception 'invalid_points'; end if;
  if p_recurrence is null or p_recurrence not in ('daily','weekly','once') then
    raise exception 'invalid_recurrence';
  end if;
  today := (now() at time zone 'America/Sao_Paulo')::date;
  before_period := mission_period(mission.data->>'recurrence', today);
  after_period := mission_period(p_recurrence, today);
  -- O que a criança já marcou e ainda espera resposta acompanha a nova repetição.
  if before_period <> after_period then
    update mission_checks c set period = after_period
     where c.mission_id = p_mission and c.period = before_period and c.status = 'pending'
       and not exists (select 1 from mission_checks o
                        where o.mission_id = p_mission and o.period = after_period);
  end if;
  update items set title = new_title, updated_at = now(),
         data = data || jsonb_build_object('points', p_points, 'obligation', p_points = 0,
                                           'recurrence', p_recurrence)
   where id = p_mission;
end $$;

create function kids_awaiting() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from mission_checks c
    join items i on i.id = c.mission_id
   where c.status = 'pending' and i.kind = 'kid_mission' and i.deleted_at is null
     and is_guardian(i.space_id);
$$;

-- ---------- Marcar missão, inclusive o que foi marcado sem internet (RN-102) ----------
-- Interna. p_day é o dia em que a criança marcou; p_marked_at, o momento.
create function kid_submit(p_mission items, p_done boolean, p_day date, p_marked_at timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  day date := coalesce(p_day, today);
  marked timestamptz := least(coalesce(p_marked_at, now()), now());
  current_period date;
begin
  if day > today or day < today - 7
     or day < (p_mission.created_at at time zone 'America/Sao_Paulo')::date then
    raise exception 'mission_expired';
  end if;
  current_period := mission_period(p_mission.data->>'recurrence', day);
  if p_done is true then
    insert into mission_checks (mission_id, period, status, submitted_at)
    values (p_mission.id, current_period, 'pending', marked)
    on conflict (mission_id, period) do update
      set status = 'pending', note = null, submitted_at = excluded.submitted_at
      -- Uma marcação antiga, que chegou atrasada, não desfaz o pedido para refazer.
      where mission_checks.status = 'returned'
        and mission_checks.decided_at < excluded.submitted_at;
  elsif p_done is false then
    delete from mission_checks
     where mission_id = p_mission.id and period = current_period and status = 'pending';
  end if;
end $$;

drop function submit_mission(uuid, boolean);
create function submit_mission(
  p_mission uuid, p_done boolean, p_day date default null, p_marked_at timestamptz default null)
returns void language plpgsql security definer set search_path = public as $$
declare m record;
begin
  m := require_mission(p_mission);
  perform kid_submit(m.mission, p_done, p_day, p_marked_at);
end $$;

-- ---------- O aparelho da própria criança ----------
-- A criança não tem conta. O aparelho recebe um segredo longo, do qual o banco guarda só o
-- resumo, e com ele só alcança o que é daquela criança. O responsável desliga quando quiser.
create table kids_pairing_codes (
  member_id uuid primary key references space_members(id) on delete cascade,
  code_hash text not null unique,
  created_by uuid not null references profiles(id) on delete cascade,
  expires_at timestamptz not null
);
create table kids_devices (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references space_members(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid references profiles(id) on delete set null,
  paired_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index on kids_devices (member_id);
-- Ninguém lê nem escreve direto: só as funções.
revoke all on kids_pairing_codes, kids_devices from anon, authenticated;
alter table kids_pairing_codes enable row level security;
alter table kids_devices enable row level security;

create function secret_hash(p_secret text) returns text
language sql immutable set search_path = public as $$
  select encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');
$$;

-- Um código por criança, de uso único, que vale 10 minutos.
create function create_kids_pairing(p_member uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user(); child space_members;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid());
  code text := '';
  i int;
begin
  child := require_child(p_member);
  -- Os 8 últimos bytes do UUID v4: 5 bits de cada um.
  for i in 8..15 loop
    code := code || substr(alphabet, 1 + ((get_byte(bytes, i) # (get_byte(bytes, i - 8))) & 31), 1);
  end loop;
  insert into kids_pairing_codes (member_id, code_hash, created_by, expires_at)
  values (child.id, secret_hash(code), uid, now() + interval '10 minutes')
  on conflict (member_id) do update
    set code_hash = excluded.code_hash, created_by = excluded.created_by,
        expires_at = excluded.expires_at;
  return code;
end $$;

-- Chamada pelo aparelho da criança, sem conta. Devolve o segredo uma única vez.
create function pair_kids_device(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare
  entry kids_pairing_codes%rowtype; token text;
  typed text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  select * into entry from kids_pairing_codes
   where code_hash = secret_hash(typed) and expires_at > now() for update;
  if not found then raise exception 'pairing_invalid'; end if;
  perform 1 from space_members m join spaces s on s.id = m.space_id
    where m.id = entry.member_id and m.role = 'dependent' and m.left_at is null and s.kind = 'family'
    for update of m;
  if not found then raise exception 'pairing_invalid'; end if;
  if (select count(*) from kids_devices
       where member_id = entry.member_id and revoked_at is null) >= 5 then
    raise exception 'too_many_devices';
  end if;
  token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into kids_devices (member_id, token_hash, created_by)
  values (entry.member_id, secret_hash(token), entry.created_by);
  delete from kids_pairing_codes where member_id = entry.member_id;
  return token;
end $$;

-- Interna: o aparelho ligado a uma criança que continua na Família.
create function require_kids_device(p_token text) returns kids_devices
language plpgsql security definer set search_path = public as $$
declare device kids_devices%rowtype;
begin
  select d.* into device from kids_devices d
    join space_members m on m.id = d.member_id and m.role = 'dependent' and m.left_at is null
    join spaces s on s.id = m.space_id and s.kind = 'family'
   where d.token_hash = secret_hash(coalesce(p_token, '')) and d.revoked_at is null;
  if not found then raise exception 'device_revoked'; end if;
  return device;
end $$;

-- Só o que a tela da criança mostra. Nada dos adultos nem de outras crianças.
create function kids_device_state(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  device kids_devices; child space_members%rowtype;
  today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  device := require_kids_device(p_token);
  update kids_devices set last_seen_at = now()
   where id = device.id and last_seen_at < now() - interval '1 minute';
  select * into child from space_members where id = device.member_id;
  return jsonb_build_object(
    'childId', child.id,
    'childName', child.display_name,
    'today', today,
    'dailyCap', (select coalesce((settings->>'daily_point_cap')::int, 30) from spaces where id = child.space_id),
    'balance', (select coalesce(sum(delta), 0) from point_ledger where member_id = child.id),
    'earnedToday', (select coalesce(sum(delta), 0) from point_ledger
                     where member_id = child.id and delta > 0
                       and (created_at at time zone 'America/Sao_Paulo')::date = today),
    'missions', coalesce((select jsonb_agg(jsonb_build_object(
          'id', i.id, 'title', i.title, 'memberId', child.id,
          'points', (i.data->>'points')::int, 'recurrence', i.data->>'recurrence') order by i.created_at)
        from items i where i.space_id = child.space_id and i.kind = 'kid_mission'
         and i.deleted_at is null and i.data->>'member_id' = child.id::text), '[]'),
    'checks', coalesce((select jsonb_agg(jsonb_build_object(
          'missionId', c.mission_id, 'period', c.period, 'status', c.status, 'granted', c.granted,
          'note', c.note, 'decidedDay', (c.decided_at at time zone 'America/Sao_Paulo')::date))
        from mission_checks c join items i on i.id = c.mission_id
       where i.space_id = child.space_id and i.deleted_at is null and i.data->>'member_id' = child.id::text
         and (c.status = 'pending' or c.period = date '2000-01-01' or c.period >= today - 14)), '[]'),
    'rewards', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'cost', r.cost)
                                          order by r.cost)
        from rewards r where r.space_id = child.space_id and r.deleted_at is null), '[]'));
end $$;

create function kids_device_submit(
  p_token text, p_mission uuid, p_done boolean, p_day date default null,
  p_marked_at timestamptz default null)
returns void language plpgsql security definer set search_path = public as $$
declare device kids_devices; mission items%rowtype;
begin
  device := require_kids_device(p_token);
  -- A mesma trava da aprovação, para as duas não se atravessarem.
  perform 1 from space_members where id = device.member_id for update;
  select * into mission from items
   where id = p_mission and kind = 'kid_mission' and deleted_at is null
     and data->>'member_id' = device.member_id::text;
  if not found then raise exception 'mission_not_found'; end if;
  perform kid_submit(mission, p_done, p_day, p_marked_at);
end $$;

create function kids_device_disconnect(p_token text) returns void
language sql security definer set search_path = public as $$
  update kids_devices set revoked_at = now()
   where token_hash = secret_hash(coalesce(p_token, '')) and revoked_at is null;
$$;

create function kids_device_list(p_space uuid)
returns table (id uuid, member_id uuid, paired_at timestamptz, last_seen_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d.id, d.member_id, d.paired_at, d.last_seen_at
    from kids_devices d join space_members m on m.id = d.member_id
   where m.space_id = p_space and is_guardian(p_space) and d.revoked_at is null
   order by d.paired_at;
$$;

create function revoke_kids_device(p_device uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_user();
  update kids_devices d set revoked_at = now()
    from space_members m
   where d.id = p_device and m.id = d.member_id and d.revoked_at is null and is_guardian(m.space_id);
  if not found then raise exception 'device_not_found'; end if;
end $$;

-- ---------- Privilégios ----------
revoke all on function keep_own_money, require_family_member, kid_submit, secret_hash,
  require_kids_device from public, anon, authenticated;
revoke all on function share_bill, share_goal, set_family_role, transfer_family_ownership,
  set_daily_point_cap, update_mission, kids_awaiting, submit_mission, create_kids_pairing,
  kids_device_list, revoke_kids_device from public, anon;
grant execute on function share_bill, share_goal, set_family_role, transfer_family_ownership,
  set_daily_point_cap, update_mission, kids_awaiting, submit_mission, create_kids_pairing,
  kids_device_list, revoke_kids_device to authenticated;
-- As únicas funções abertas a quem não tem conta: tudo depende do código ou do segredo.
revoke all on function pair_kids_device, kids_device_state, kids_device_submit,
  kids_device_disconnect from public, authenticated;
grant execute on function pair_kids_device, kids_device_state, kids_device_submit,
  kids_device_disconnect to anon;
