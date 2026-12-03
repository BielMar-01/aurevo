-- Aurevo: etiquetas e etapas (subtarefas) de uma tarefa. Ficam em data->'tags' (até 5 textos de até
-- 20 caracteres) e data->'steps' (até 20 etapas {id, title, done}). Etapas não combinam com repetição,
-- porque a próxima repetição herdaria etapas já marcadas.

create function task_tags_ok(p_tags jsonb) returns boolean
language sql immutable as $$
  select coalesce(
    jsonb_typeof(p_tags) = 'array'
    and jsonb_array_length(p_tags) <= 5
    and not exists (
      select 1 from jsonb_array_elements(p_tags) t
       where jsonb_typeof(t) <> 'string'
          or length(t #>> '{}') not between 1 and 20
          or (t #>> '{}') !~ '^[[:alnum:]][[:alnum:] -]*$')
    and (select count(distinct t) = jsonb_array_length(p_tags) from jsonb_array_elements(p_tags) t), false)
$$;

create function task_steps_ok(p_steps jsonb) returns boolean
language sql immutable as $$
  select coalesce(
    jsonb_typeof(p_steps) = 'array'
    and jsonb_array_length(p_steps) <= 20
    and not exists (
      select 1 from jsonb_array_elements(p_steps) s
       where jsonb_typeof(s) <> 'object'
          or (select count(*) from jsonb_object_keys(s)) <> 3
          or not (s ?& array['id', 'title', 'done'])
          or jsonb_typeof(s->'id') <> 'string' or (s->>'id') !~ '^[a-z0-9]{4,12}$'
          or jsonb_typeof(s->'title') <> 'string' or length(s->>'title') not between 1 and 100
          or jsonb_typeof(s->'done') <> 'boolean')
    and (select count(distinct s->>'id') = jsonb_array_length(p_steps) from jsonb_array_elements(p_steps) s), false)
$$;

alter table items add constraint task_tags_are_valid check (
  not coalesce(data ? 'tags', false) or coalesce(kind = 'task' and task_tags_ok(data->'tags'), false));

alter table items add constraint task_steps_are_valid check (
  not coalesce(data ? 'steps', false)
  or coalesce(kind = 'task' and not data ? 'repeat' and task_steps_ok(data->'steps'), false));

-- Marca ou desmarca uma etapa, de uma vez no banco: duas pessoas marcando etapas diferentes da
-- mesma tarefa compartilhada não se sobrescrevem. Vale para quem enxerga a tarefa (RN-034).
create function set_task_step(p_item uuid, p_step text, p_done boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); item items%rowtype; changed boolean;
begin
  select * into item from items
   where id = p_item and kind = 'task' and deleted_at is null and data ? 'steps'
     and is_member(space_id) and (owner_id = uid or visibility = 'shared')
     for update;
  if not found then return false; end if;
  select exists (select 1 from jsonb_array_elements(item.data->'steps') s where s->>'id' = p_step)
    into changed;
  if not changed then return false; end if;
  update items
     set data = jsonb_set(data, '{steps}', (
           select jsonb_agg(case when s->>'id' = p_step then jsonb_set(s, '{done}', to_jsonb(p_done)) else s end
                            order by o)
             from jsonb_array_elements(item.data->'steps') with ordinality as t(s, o))),
         updated_at = now()
   where id = item.id;
  return true;
end $$;
revoke all on function set_task_step from public, anon;
grant execute on function set_task_step to authenticated;
