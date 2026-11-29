-- Aurevo: tarefas com repetição completa, responsável e rodízio; listas criadas pela pessoa;
-- hábitos com meta de frequência.

-- ---------- Repetição ----------
alter table items drop constraint task_repeat_is_valid;
alter table items add constraint task_repeat_is_valid check (
  kind <> 'task' or not coalesce(data ? 'repeat', false) or coalesce(
    due_at is not null
    and data->>'repeat' in ('daily','weekly','monthly')
    and (data->>'repeat' <> 'monthly' or (
      jsonb_typeof(data->'repeat_day') = 'number'
      and (data->>'repeat_day')::numeric between 1 and 31
      and (data->>'repeat_day')::numeric % 1 = 0))
    and (not data ? 'every' or (
      jsonb_typeof(data->'every') = 'number'
      and (data->>'every')::numeric between 1 and 99
      and (data->>'every')::numeric % 1 = 0))
    and (not data ? 'weekdays' or (
      data->>'repeat' = 'weekly'
      and jsonb_typeof(data->'weekdays') = 'array'
      and jsonb_array_length(data->'weekdays') between 1 and 7
      and data->'weekdays' <@ '[0,1,2,3,4,5,6]'::jsonb))
    and (not data ? 'until' or data->>'until' ~ '^\d{4}-\d{2}-\d{2}$'), false));

-- Próxima data: a primeira depois do prazo e também depois do dia da conclusão. Nulo quando a
-- repetição terminou. A mesma regra está em packages/core/src/recurrence.ts (nextTaskDay).
drop function next_task_due(timestamptz, text, int, timestamptz);
create function next_task_due(p_due timestamptz, p_data jsonb, p_done timestamptz)
returns timestamptz language plpgsql stable set search_path = public as $$
declare
  due_day date := (p_due at time zone 'America/Sao_Paulo')::date;
  after_day date := greatest(due_day, (p_done at time zone 'America/Sao_Paulo')::date);
  every int := coalesce((p_data->>'every')::int, 1);
  step int;
  next_due timestamptz := p_due;
  next_day date;
begin
  if p_data->>'repeat' = 'monthly' then
    loop
      for i in 1..every loop
        next_due := next_monthly_due(next_due, (p_data->>'repeat_day')::int);
      end loop;
      next_day := (next_due at time zone 'America/Sao_Paulo')::date;
      exit when next_day > after_day;
    end loop;
  elsif p_data ? 'weekdays' then
    next_day := after_day;
    loop
      next_day := next_day + 1;
      exit when p_data->'weekdays' @> to_jsonb(extract(dow from next_day)::int)
        -- Com "a cada N semanas", as semanas contam a partir da semana do prazo.
        and ((date_trunc('week', next_day::timestamp)::date
              - date_trunc('week', due_day::timestamp)::date) / 7) % every = 0;
    end loop;
  else
    step := case p_data->>'repeat' when 'weekly' then 7 else 1 end * every;
    next_day := due_day + ((after_day - due_day) / step + 1) * step;
  end if;
  if p_data ? 'until' and next_day > (p_data->>'until')::date then return null; end if;
  return (next_day + time '12:00') at time zone 'America/Sao_Paulo';
end $$;

-- ---------- Responsável e rodízio (RN-048) ----------
create function is_active_adult(p_space uuid, p_user text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members
                  where space_id = p_space and left_at is null and user_id::text = p_user);
$$;

-- Os dados da tarefa sem quem saiu: o rodízio segue com quem ficou e a vez passa adiante.
-- p_advance passa a vez, para a próxima repetição.
create function task_assignment(p_space uuid, p_data jsonb, p_advance boolean)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  base jsonb := p_data - 'assignee' - 'rotation';
  list text[]; kept text[]; current_one text := p_data->>'assignee';
  start_at int; size int; candidate text; chosen text;
begin
  if not p_data ? 'rotation' then
    if current_one is not null and is_active_adult(p_space, current_one) then return p_data; end if;
    return base;
  end if;
  select array_agg(value order by position) into list
    from jsonb_array_elements_text(p_data->'rotation') with ordinality as r(value, position);
  select array_agg(value order by position) into kept
    from unnest(list) with ordinality as r(value, position) where is_active_adult(p_space, value);
  if kept is null then return base; end if;
  size := array_length(list, 1);
  start_at := coalesce(array_position(list, current_one), 1) - 1;
  for step in (case when p_advance then 1 else 0 end)..size loop
    candidate := list[1 + (start_at + step) % size];
    if candidate = any(kept) then chosen := candidate; exit; end if;
  end loop;
  base := base || jsonb_build_object('assignee', chosen);
  if array_length(kept, 1) >= 2 then base := base || jsonb_build_object('rotation', to_jsonb(kept)); end if;
  return base;
end $$;

create function check_task_assignment() returns trigger
language plpgsql security definer set search_path = public as $$
declare people text[];
begin
  if new.kind <> 'task' or not new.data ?| array['assignee','rotation'] then return new; end if;
  if tg_op = 'UPDATE' and new.space_id = old.space_id
     and new.data->'assignee' is not distinct from old.data->'assignee'
     and new.data->'rotation' is not distinct from old.data->'rotation' then
    return new;
  end if;
  if new.visibility <> 'shared' or jsonb_typeof(new.data->'assignee') is distinct from 'string'
     or not is_active_adult(new.space_id, new.data->>'assignee') then
    raise exception 'invalid_assignee';
  end if;
  if new.data ? 'rotation' then
    if jsonb_typeof(new.data->'rotation') <> 'array' then raise exception 'invalid_assignee'; end if;
    select array_agg(value) into people from jsonb_array_elements_text(new.data->'rotation');
    if coalesce(array_length(people, 1), 0) not between 2 and 12
       or (select count(distinct p) from unnest(people) p) <> array_length(people, 1)
       or not (new.data->>'assignee') = any(people)
       or exists (select 1 from unnest(people) p where not is_active_adult(new.space_id, p)) then
      raise exception 'invalid_assignee';
    end if;
  end if;
  return new;
end $$;
create trigger items_assignment before insert or update on items
  for each row execute function check_task_assignment();

-- Quem sai do espaço deixa de ser responsável pelas tarefas abertas.
create function release_tasks() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update items set data = task_assignment(space_id, data, false)
   where space_id = old.space_id and kind = 'task' and done_at is null
     and (data->>'assignee' = old.user_id::text or data->'rotation' ? old.user_id::text);
  return null;
end $$;
create trigger members_release_tasks after update on space_members
  for each row when (old.user_id is not null and old.left_at is null and new.left_at is not null)
  execute function release_tasks();

create or replace function set_item_done(p_item uuid, p_done_at timestamptz, p_next_id uuid default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); item items%rowtype; next_due timestamptz;
begin
  select * into item from items
   where id = p_item and kind in ('task','list_item') and deleted_at is null
     and is_member(space_id) and (owner_id = uid or visibility = 'shared')
     for update;
  if not found then return false; end if;
  update items set done_at = p_done_at, updated_at = now() where id = item.id;

  if p_done_at is null then
    -- Remove a próxima só se ninguém mexeu nela.
    if item.done_at is not null and item.data ? 'repeat' then
      delete from items n
       where n.previous_task_id = item.id and n.owner_id is not distinct from item.owner_id
         and n.space_id = item.space_id
         and n.done_at is null and n.deleted_at is null
         and n.title = item.title
         and n.data - 'assignee' - 'rotation' = item.data - 'assignee' - 'rotation'
         and n.due_at is not distinct from next_task_due(item.due_at, item.data, item.done_at)
         and not exists (select 1 from items m where m.previous_task_id = n.id);
    end if;
  -- Uma próxima já excluída conta como existente: a pessoa encerrou a repetição.
  elsif item.kind = 'task' and item.data ? 'repeat'
        and not exists (select 1 from items
                         where previous_task_id = item.id
                           and owner_id is not distinct from item.owner_id) then
    next_due := next_task_due(item.due_at, item.data, p_done_at);
    if next_due is not null then
      insert into items (id, space_id, owner_id, kind, visibility, title, due_at, data,
                         created_at, previous_task_id)
      -- Sem id do aparelho (versão antiga guardada offline), o banco gera um.
      -- A próxima continua sendo de quem criou a tarefa.
      values (coalesce(p_next_id, gen_random_uuid()), item.space_id, item.owner_id, 'task',
              item.visibility, item.title, next_due,
              task_assignment(item.space_id, item.data, true), p_done_at, item.id)
      on conflict do nothing;
    end if;
  end if;
  return true;
end $$;

-- ---------- Listas criadas pela pessoa (RN-045) ----------
create table lists (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid references profiles(id) on delete set null,     -- nulo = "ex-membro"
  name text not null check (length(trim(name)) between 1 and 40),
  priced boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on lists (space_id);
create index on lists (owner_id);
revoke all on lists from anon, authenticated;
grant select, insert (id, space_id, owner_id, name, priced, created_at), update (name)
  on lists to authenticated;
alter table lists enable row level security;
create policy lists_read on lists for select using (is_member(space_id));
create policy lists_insert on lists for insert
  with check (owner_id = auth.uid() and is_member(space_id));
create policy lists_rename on lists for update
  using (is_member(space_id)) with check (is_member(space_id));

alter table items drop constraint list_item_is_valid;
alter table items add constraint list_item_is_valid check (
  kind <> 'list_item' or coalesce(
    (data->>'list' in ('market','house','wishes')
     or data->>'list' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    and (data->'price_cents' is null
         or jsonb_typeof(data->'price_cents') = 'null'
         or (jsonb_typeof(data->'price_cents') = 'number'
             and (data->>'price_cents')::numeric between 0 and 100000000000
             and (data->>'price_cents')::numeric % 1 = 0))
    and (not data ? 'quantity' or (
      jsonb_typeof(data->'quantity') = 'string'
      and length(data->>'quantity') between 1 and 20)), false));

-- Um item de uma lista criada fica sempre no mesmo espaço dela.
create function check_item_list() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Chaves fixas e valores inválidos ficam por conta da regra list_item_is_valid.
  if new.kind <> 'list_item' or coalesce(new.data->>'list', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.space_id = old.space_id
     and new.data->>'list' = old.data->>'list' then
    return new;
  end if;
  -- A trava impede anotar numa lista que está sendo excluída.
  perform 1 from lists
   where id::text = new.data->>'list' and space_id = new.space_id and deleted_at is null
     for share;
  if not found then raise exception 'list_not_found'; end if;
  return new;
end $$;
create trigger items_list before insert or update on items
  for each row execute function check_item_list();

-- Excluir a lista leva os itens. Só quem criou ou o Dono do espaço (RN-034).
create function delete_list(p_list uuid, p_at timestamptz default now()) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); l lists%rowtype;
begin
  select * into l from lists where id = p_list and is_member(space_id) for update;
  if not found then return false; end if;
  if l.owner_id is distinct from uid
     and not exists (select 1 from spaces where id = l.space_id and owner_id = uid) then
    return false;
  end if;
  if l.deleted_at is not null then return true; end if;          -- reenvio
  update lists set deleted_at = coalesce(p_at, now()) where id = l.id;
  -- Quem pode apagar a lista pode apagar os itens, mesmo os de outra pessoa.
  perform set_config('aurevo.deleting_list', l.id::text, true);
  update items set deleted_at = coalesce(p_at, now())
   where space_id = l.space_id and kind = 'list_item' and data->>'list' = l.id::text
     and deleted_at is null;
  perform set_config('aurevo.deleting_list', '', true);
  return true;
end $$;

-- Muda a lista inteira entre "Só você", Casal e Família. Só quem criou, e só se todos os
-- itens forem dela: o que outra pessoa anotou não pode virar privado de quem criou.
create function move_list(p_list uuid, p_to text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); l lists%rowtype; target uuid; item_id uuid;
begin
  select * into l from lists
   where id = p_list and owner_id = uid and deleted_at is null and is_member(space_id)
     for update;
  if not found then return false; end if;
  target := case p_to when 'personal' then personal_space_of(uid)
                      when 'couple' then couple_of(uid)
                      when 'family' then family_of(uid) end;
  if target is null then return false; end if;
  if target = l.space_id then return true; end if;
  if exists (select 1 from items where space_id = l.space_id and kind = 'list_item'
                and data->>'list' = l.id::text and deleted_at is null
                and owner_id is distinct from uid) then
    return false;
  end if;
  update lists set space_id = target where id = l.id;           -- antes dos itens
  for item_id in
    select id from items where space_id = l.space_id and kind = 'list_item'
       and data->>'list' = l.id::text and deleted_at is null
  loop
    perform set_config('aurevo.moving', item_id::text, true);
    update items set space_id = target,
           visibility = (case when p_to = 'personal' then 'private' else 'shared' end)::visibility
     where id = item_id;
  end loop;
  perform set_config('aurevo.moving', '', true);
  return true;
end $$;

create or replace function guard_item_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if new.kind <> old.kind
     or (new.owner_id is distinct from old.owner_id
         -- coalesce: sem ele, a configuração ausente (nula) deixaria a troca passar.
         and not (new.owner_id is null
                  and coalesce(current_setting('aurevo.erasing', true), '') = 'on'))
     or (new.space_id <> old.space_id
         and current_setting('aurevo.moving', true) is distinct from old.id::text) then
    raise exception 'immutable_column';
  end if;
  -- RN-035: só o dono muda quem vê o item.
  if new.visibility <> old.visibility and uid is distinct from old.owner_id then
    raise exception 'only_owner_changes_visibility';
  end if;
  -- RN-034: excluir é só de quem criou ou do Dono do espaço. Numa lista compartilhada,
  -- qualquer membro tira itens (a exclusão é lógica).
  if new.deleted_at is distinct from old.deleted_at and uid is distinct from old.owner_id
     and not (old.kind = 'list_item' and old.visibility = 'shared' and is_member(old.space_id))
     and not (old.kind = 'list_item'
              and coalesce(current_setting('aurevo.deleting_list', true), '') = old.data->>'list')
     and not exists (select 1 from spaces where id = old.space_id and owner_id = uid) then
    raise exception 'only_owner_deletes';
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Mudar quem vê desfaz o responsável; item de lista criada só muda junto com a lista.
create or replace function move_item_to(p_item uuid, p_to text) returns boolean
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
  if target = item.space_id then return true; end if;
  if item.kind = 'list_item' and item.data->>'list' not in ('market','house','wishes') then
    return false;
  end if;
  perform set_config('aurevo.moving', item.id::text, true);
  update items set space_id = target,
                   data = case when kind = 'task' then data - 'assignee' - 'rotation' else data end,
                   visibility = (case when p_to = 'personal' then 'private' else 'shared' end)::visibility
   where id = item.id;
  perform set_config('aurevo.moving', '', true);
  return true;
end $$;

-- ---------- Hábitos: meta de frequência (RN-041) ----------
alter table items add constraint habit_goal_is_valid check (
  kind <> 'habit' or coalesce(
    not (data ? 'weekdays' and data ? 'times_per_week')
    and (not data ? 'weekdays' or (
      jsonb_typeof(data->'weekdays') = 'array'
      and jsonb_array_length(data->'weekdays') between 1 and 7
      and data->'weekdays' <@ '[0,1,2,3,4,5,6]'::jsonb))
    and (not data ? 'times_per_week' or (
      jsonb_typeof(data->'times_per_week') = 'number'
      and (data->>'times_per_week')::numeric between 1 and 6
      and (data->>'times_per_week')::numeric % 1 = 0)), false));

-- ---------- Convite: um espaço com listas criadas também não é descartado ----------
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
  for k in select jsonb_object_keys(coalesce(p_shares, '{}')) loop
    insert into space_shares (space_id, user_id, key, enabled)
    values (sp.id, uid, k, coalesce((p_shares->>k)::boolean, false))
    on conflict (space_id, user_id, key) do update set enabled = excluded.enabled;
  end loop;
  update invites set used_at = now(), used_by = uid where id = inv.id;
  return sp.id;
end $$;

-- ---------- Privilégios das funções ----------
revoke all on function next_task_due, is_active_adult, task_assignment, check_task_assignment,
  release_tasks, check_item_list from public, anon, authenticated;
revoke all on function delete_list, move_list from public, anon;
grant execute on function delete_list, move_list to authenticated;
