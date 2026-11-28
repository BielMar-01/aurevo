-- Aurevo: listas (mercado, casa, desejos) e tarefas que se repetem.
-- Concluir e reabrir passam por set_item_done, que cria ou remove a próxima na mesma transação.

alter table items add column previous_task_id uuid references items(id) on delete set null;
create unique index on items (owner_id, previous_task_id)
  where previous_task_id is not null and deleted_at is null;

alter table items add constraint list_item_is_valid check (
  kind <> 'list_item' or coalesce(
    data->>'list' in ('market','house','wishes')
    and (data->'price_cents' is null
         or jsonb_typeof(data->'price_cents') = 'null'
         or (jsonb_typeof(data->'price_cents') = 'number'
             and (data->>'price_cents')::numeric between 0 and 100000000000
             and (data->>'price_cents')::numeric % 1 = 0)), false));

alter table items add constraint task_repeat_is_valid check (
  kind <> 'task' or not coalesce(data ? 'repeat', false) or coalesce(
    due_at is not null
    and data->>'repeat' in ('daily','weekly','monthly')
    and (data->>'repeat' <> 'monthly' or (
      jsonb_typeof(data->'repeat_day') = 'number'
      and (data->>'repeat_day')::numeric between 1 and 31
      and (data->>'repeat_day')::numeric % 1 = 0)), false));

-- Primeira data depois do prazo e também depois do dia da conclusão. A mesma regra está em
-- packages/core/src/recurrence.ts (nextTaskDay).
create function next_task_due(p_due timestamptz, p_repeat text, p_day int, p_done timestamptz)
returns timestamptz language plpgsql stable set search_path = public as $$
declare
  due_day date := (p_due at time zone 'America/Sao_Paulo')::date;
  after_day date := greatest(due_day, (p_done at time zone 'America/Sao_Paulo')::date);
  step int := case p_repeat when 'weekly' then 7 else 1 end;
  next_due timestamptz := p_due;
begin
  if p_repeat = 'monthly' then
    loop
      next_due := next_monthly_due(next_due, p_day);
      exit when (next_due at time zone 'America/Sao_Paulo')::date > after_day;
    end loop;
    return next_due;
  end if;
  return ((due_day + ((after_day - due_day) / step + 1) * step) + time '12:00')
         at time zone 'America/Sao_Paulo';
end $$;
revoke all on function next_task_due from public, anon, authenticated;

-- Marca ou desmarca uma tarefa ou um item de lista da própria pessoa.
-- Devolve false quando o item não existe para ela.
create function set_item_done(p_item uuid, p_done_at timestamptz, p_next_id uuid default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); item items%rowtype;
begin
  select * into item from items
   where id = p_item and owner_id = uid and kind in ('task','list_item') and deleted_at is null
     for update;
  if not found then return false; end if;
  update items set done_at = p_done_at, updated_at = now() where id = item.id;

  if p_done_at is null then
    -- Remove a próxima só se ninguém mexeu nela.
    delete from items n
     where n.previous_task_id = item.id and n.owner_id = uid
       and n.done_at is null and n.deleted_at is null
       and n.title = item.title and n.data = item.data
       and not exists (select 1 from items m where m.previous_task_id = n.id);
  -- Uma próxima já excluída conta como existente: a pessoa encerrou a repetição.
  elsif item.kind = 'task' and item.data ? 'repeat'
        and not exists (select 1 from items
                         where owner_id = uid and previous_task_id = item.id) then
    insert into items (id, space_id, owner_id, kind, visibility, title, due_at, data,
                       created_at, previous_task_id)
    -- Sem id do aparelho (versão antiga guardada offline), o banco gera um.
    values (coalesce(p_next_id, gen_random_uuid()), item.space_id, uid, 'task', item.visibility, item.title,
            next_task_due(item.due_at, item.data->>'repeat',
                          (item.data->>'repeat_day')::int, p_done_at),
            item.data, p_done_at, item.id)
    on conflict do nothing;
  end if;
  return true;
end $$;
revoke all on function set_item_done from public, anon;
grant execute on function set_item_done to authenticated;
