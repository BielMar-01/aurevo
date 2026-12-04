-- Aurevo: subtarefas (RN-177). Uma subtarefa é uma tarefa filha de outra tarefa, um nível só, até 30 por tarefa.
-- Nasce no mesmo espaço e com a mesma visibilidade da tarefa mãe e só quem criou a mãe cria subtarefas.
-- Excluir a mãe tira as filhas junto; a mãe não pode se repetir.

alter table items add column parent_task_id uuid references items(id) on delete cascade;
create index items_parent_task_idx on items (parent_task_id) where parent_task_id is not null;
alter table items add constraint item_parent_only_task check (parent_task_id is null or kind = 'task');
grant select, insert (parent_task_id) on items to authenticated;

create function guard_subtask() returns trigger
language plpgsql security definer set search_path = public as $$
declare parent items%rowtype;
begin
  if tg_op = 'UPDATE' then
    if new.parent_task_id is distinct from old.parent_task_id then raise exception 'immutable_column'; end if;
    -- Uma tarefa que já tem subtarefas não passa a se repetir.
    if new.data ? 'repeat' and not (old.data ? 'repeat')
       and exists (select 1 from items c where c.parent_task_id = new.id and c.deleted_at is null) then
      raise exception 'subtasks_dont_repeat';
    end if;
    return new;
  end if;
  if new.parent_task_id is null then return new; end if;
  select * into parent from items where id = new.parent_task_id;
  if not found or parent.kind <> 'task' or parent.deleted_at is not null or parent.parent_task_id is not null
     or parent.space_id <> new.space_id or parent.visibility <> new.visibility
     or parent.owner_id <> new.owner_id or new.data ? 'repeat' or parent.data ? 'repeat'
     or new.id = parent.id then
    raise exception 'invalid_parent';
  end if;
  if (select count(*) from items c where c.parent_task_id = parent.id and c.deleted_at is null) >= 30 then
    raise exception 'subtask_limit' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function guard_subtask() from public, anon, authenticated;
create trigger items_subtask_guard before insert or update on items for each row execute function guard_subtask();

-- Excluir ou restaurar a mãe leva as filhas junto.
create function cascade_subtask_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'task' and new.deleted_at is distinct from old.deleted_at then
    if new.deleted_at is not null then
      update items set deleted_at = new.deleted_at where parent_task_id = new.id and deleted_at is null;
    else
      update items set deleted_at = null where parent_task_id = new.id and deleted_at = old.deleted_at;
    end if;
  end if;
  return null;
end $$;
revoke all on function cascade_subtask_delete() from public, anon, authenticated;
create trigger items_subtask_cascade after update of deleted_at on items for each row execute function cascade_subtask_delete();

-- Mover a mãe para outro espaço leva as filhas.
create or replace function move_item_to(p_item uuid, p_to text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); item items%rowtype; target uuid; child uuid;
begin
  select * into item from items
   where id = p_item and owner_id = uid and kind in ('task','list_item','habit') and deleted_at is null
     and is_member(space_id)
     for update;
  if not found then return false; end if;
  -- Uma subtarefa acompanha a mãe: não se move sozinha.
  if item.parent_task_id is not null then return false; end if;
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
  for child in select id from items where parent_task_id = item.id and deleted_at is null loop
    perform set_config('aurevo.moving', child::text, true);
    update items set space_id = target,
                     data = data - 'assignee' - 'rotation',
                     visibility = (case when p_to = 'personal' then 'private' else 'shared' end)::visibility
     where id = child;
  end loop;
  perform set_config('aurevo.moving', '', true);
  return true;
end $$;
