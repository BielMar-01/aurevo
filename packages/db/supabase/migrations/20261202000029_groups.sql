-- Aurevo: Grupos. Até 20 pessoas compartilham avanços de hábitos e treinos.
-- Cada pessoa escolhe o que entra: os hábitos um a um e, nos treinos, só dia, tempo e número de
-- séries. Carga, repetições, nomes de exercício e fichas nunca saem de quem treinou.
-- Quem pode ver é decidido aqui no banco; a tela só mostra o que a função devolve.

-- ---------- O que cada pessoa escolheu compartilhar ----------
create table group_habits (
  space_id uuid not null references spaces(id) on delete cascade,
  user_id  uuid not null references profiles(id) on delete cascade,
  item_id  uuid not null references items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (space_id, item_id)
);
create index on group_habits (space_id, user_id);

revoke all on group_habits from anon, authenticated;
grant select, delete, insert (space_id, user_id, item_id) on group_habits to authenticated;
alter table group_habits enable row level security;

-- Cada pessoa só enxerga o que ela mesma marcou; o conjunto do grupo só sai por group_feed.
create policy group_habits_own_read on group_habits for select using (user_id = auth.uid());
create policy group_habits_own_delete on group_habits for delete using (user_id = auth.uid());
create policy group_habits_own_insert on group_habits for insert with check (
  user_id = auth.uid()
  and is_member(space_id)
  and exists (select 1 from spaces where id = space_id and kind = 'group')
  and exists (select 1 from items i
               where i.id = item_id and i.owner_id = auth.uid() and i.kind = 'habit'
                 and i.deleted_at is null));

create function limit_group_habits() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from group_habits
       where space_id = new.space_id and user_id = new.user_id) >= 20 then
    raise exception 'too_many_shared_habits';
  end if;
  return new;
end $$;
create trigger group_habits_limit before insert on group_habits
  for each row execute function limit_group_habits();

-- Quem sai (ou é tirado) leva as escolhas embora: ao voltar, começa sem compartilhar nada.
create function drop_group_sharing() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from group_habits where space_id = new.space_id and user_id = old.user_id;
  delete from space_shares where space_id = new.space_id and user_id = old.user_id and key = 'workouts';
  return null;
end $$;
create trigger members_drop_group_sharing after update on space_members
  for each row when (old.user_id is not null and old.left_at is null and new.left_at is not null)
  execute function drop_group_sharing();

-- ---------- Criar, renomear e apagar ----------
create function create_group(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); nm text := trim(coalesce(p_name, '')); sp uuid;
begin
  if length(nm) not between 2 and 40 then raise exception 'invalid_group_name'; end if;
  perform 1 from profiles where id = uid for update;     -- dois toques não passam do limite
  if (select count(*) from spaces where owner_id = uid and kind = 'group') >= 10 then
    raise exception 'too_many_groups';
  end if;
  insert into spaces (kind, name, owner_id, settings)
  values ('group', nm, uid, '{"max_members":20}') returning id into sp;
  return sp;
end $$;

create function rename_group(p_space uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); nm text := trim(coalesce(p_name, ''));
begin
  if length(nm) not between 2 and 40 then raise exception 'invalid_group_name'; end if;
  update spaces set name = nm where id = p_space and kind = 'group' and owner_id = uid;
  if not found then raise exception 'owner_only'; end if;
end $$;

create function delete_group(p_space uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  delete from spaces where id = p_space and kind = 'group' and owner_id = uid;
  if not found then raise exception 'owner_only'; end if;
end $$;

create function leave_group(p_space uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  if not exists (select 1 from spaces s join space_members m on m.space_id = s.id
                  where s.id = p_space and s.kind = 'group'
                    and m.user_id = uid and m.left_at is null) then
    raise exception 'not_a_member';
  end if;
  perform remove_from_space(p_space, uid);
end $$;

-- Só quem criou o grupo (o Dono) tira alguém.
create function remove_group_member(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); m space_members%rowtype;
begin
  select sm.* into m from space_members sm join spaces s on s.id = sm.space_id
   where sm.id = p_member and s.kind = 'group' and s.owner_id = uid
     and sm.user_id is not null and sm.user_id <> uid and sm.left_at is null;
  if not found then raise exception 'cannot_remove'; end if;
  perform remove_from_space(m.space_id, m.user_id);
end $$;

-- ---------- Convite: o Dono gera, vale 7 dias e o grupo para em 20 pessoas ----------
create or replace function create_invite(p_space uuid, p_role member_role default 'member') returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  sp spaces%rowtype;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid());
  new_code text := '';
  i int;
begin
  select * into sp from spaces where id = p_space and kind in ('couple','family','group') for update;
  if not found or not can_invite(p_space) then raise exception 'cannot_invite'; end if;
  if sp.kind = 'couple' then
    if p_role is distinct from 'member' then raise exception 'cannot_invite'; end if;
    if partner_in(p_space, uid) is not null then raise exception 'space_full'; end if;
  elsif sp.kind = 'group' then
    if p_role is distinct from 'member' or sp.owner_id <> uid then raise exception 'cannot_invite'; end if;
    if (select count(*) from space_members
         where space_id = sp.id and left_at is null and user_id is not null)
       >= coalesce((sp.settings->>'max_members')::int, 20) then
      raise exception 'space_full';
    end if;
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

-- O mesmo aceite de antes; o grupo tem teto próprio (20) e não mexe em Casal nem Família.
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
     or (sp.kind = 'family' and inv.role = 'guardian' and sp.owner_id <> inv.created_by)
     or (sp.kind = 'group' and (inv.role <> 'member' or sp.owner_id <> inv.created_by)) then
    raise exception 'invite_unavailable';
  end if;
  if exists (select 1 from space_members
              where space_id = sp.id and user_id = uid and left_at is null) then
    raise exception 'already_member';
  end if;
  cap := coalesce((sp.settings->>'max_members')::int,
                  case sp.kind when 'couple' then 2 when 'group' then 20 end);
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
         or exists (select 1 from lists where space_id = current_space and deleted_at is null)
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
  -- Em grupo, nada nasce compartilhado: as escolhas vêm depois, na tela do grupo.
  if sp.kind <> 'group' then
    for k in select jsonb_object_keys(coalesce(p_shares, '{}')) loop
      insert into space_shares (space_id, user_id, key, enabled)
      values (sp.id, uid, k, coalesce((p_shares->>k)::boolean, false))
      on conflict (space_id, user_id, key) do update set enabled = excluded.enabled;
    end loop;
  end if;
  update invites set used_at = now(), used_by = uid where id = inv.id;
  return sp.id;
end $$;

-- ---------- O resumo do grupo ----------
-- Hábitos escolhidos: título, dias marcados e meta. Treinos (só de quem ligou): dia, duração e
-- número de séries. Nada além disso sai daqui, nem para o Dono.
create function group_feed(p_space uuid, p_days int default 120) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  since date;
  result jsonb;
begin
  if not exists (select 1 from spaces where id = p_space and kind = 'group') or not is_member(p_space) then
    raise exception 'not_a_member';
  end if;
  since := today - least(greatest(coalesce(p_days, 120), 7), 400);

  select jsonb_build_object('today', today, 'members', coalesce(jsonb_agg(person order by joined), '[]'))
    into result
  from (
    select sm.joined_at as joined, jsonb_build_object(
      'member_id', sm.id,
      'name', sm.display_name,
      'is_me', sm.user_id = uid,
      'is_owner', sm.role = 'owner',
      'habits', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', i.id,
          'title', i.title,
          'weekdays', i.data->'weekdays',
          'times_per_week', i.data->'times_per_week',
          'tracker', i.data->'tracker',
          'days', coalesce((select jsonb_agg(c.day order by c.day) from habit_checks c
                             where c.item_id = i.id and c.user_id = sm.user_id and c.day >= since), '[]'),
          'done', case when jsonb_typeof(i.data->'tracker') = 'object' then
                    (select coalesce(sum(c.amount), 0) from habit_checks c
                      where c.item_id = i.id and c.user_id = sm.user_id
                        and c.day between (i.data->'tracker'->>'start')::date
                                      and (i.data->'tracker'->>'end')::date) end
        ) order by i.title)
        from group_habits g join items i on i.id = g.item_id
        where g.space_id = p_space and g.user_id = sm.user_id
          and i.deleted_at is null and i.kind = 'habit'), '[]'),
      'workouts_shared', coalesce(sh.enabled, false),
      'workouts', case when coalesce(sh.enabled, false) then coalesce((
        select jsonb_agg(jsonb_build_object(
          'day', (w.started_at at time zone 'America/Sao_Paulo')::date,
          'seconds', w.seconds,
          'sets', (select coalesce(sum(jsonb_array_length(e->'sets')), 0)
                     from jsonb_array_elements(w.exercises) e)
        ) order by w.started_at)
        from workout_logs w where w.owner_id = sm.user_id and w.started_at >= since::timestamptz), '[]')
        else '[]'::jsonb end
    ) as person
    from space_members sm
    left join space_shares sh on sh.space_id = sm.space_id and sh.user_id = sm.user_id and sh.key = 'workouts'
    where sm.space_id = p_space and sm.left_at is null and sm.user_id is not null
  ) people;
  return result;
end $$;

-- ---------- Privilégios ----------
revoke all on function limit_group_habits, drop_group_sharing from public, anon, authenticated;
revoke all on function create_group, rename_group, delete_group, leave_group, remove_group_member,
  group_feed from public, anon;
grant execute on function create_group, rename_group, delete_group, leave_group, remove_group_member,
  group_feed to authenticated;
