-- Aurevo: hábitos como rastreador (meta com quantidade e período) e espaço padrão do que é novo.

-- ---------- Onde nasce uma tarefa, um hábito ou um item de lista ----------
-- Nulo: a pessoa não escolheu, e o app usa o Casal ou, sem ele, a Família.
alter table profiles add column default_share text
  check (default_share in ('personal','couple','family'));
grant update (default_share) on profiles to authenticated;

-- ---------- Meta do hábito ----------
-- Guardada em data->'tracker': quanto, de quando até quando e como somar entre as pessoas.
alter table items add constraint habit_tracker_is_valid check (
  kind <> 'habit' or not coalesce(data ? 'tracker', false) or coalesce(
    not data ? 'weekdays' and not data ? 'times_per_week'
    and jsonb_typeof(data->'tracker') = 'object'
    and jsonb_typeof(data#>'{tracker,target}') = 'number'
    and (data#>>'{tracker,target}')::numeric between 1 and 100000
    and (data#>>'{tracker,target}')::numeric % 1 = 0
    -- each: cada pessoa a sua meta. joint: o que todas fazem soma.
    and data#>>'{tracker,mode}' in ('each','joint')
    and data#>>'{tracker,start}' ~ '^\d{4}-\d{2}-\d{2}$'
    and data#>>'{tracker,end}' ~ '^\d{4}-\d{2}-\d{2}$'
    -- Até uns três anos, para o histórico continuar cabendo numa leitura.
    and (data#>>'{tracker,end}')::date - (data#>>'{tracker,start}')::date between 0 and 1099
    and (not (data->'tracker') ? 'unit' or (
      jsonb_typeof(data#>'{tracker,unit}') = 'string'
      and length(data#>>'{tracker,unit}') between 1 and 20)), false));

-- ---------- Quanto foi feito em cada dia ----------
alter table habit_checks add column amount int not null default 1
  check (amount between 1 and 100000);

-- Define a quantidade da própria pessoa num dia. Reenviar dá o mesmo resultado.
-- Desmarcar continua sendo apagar a linha.
create function set_habit_amount(p_item uuid, p_day date, p_amount int) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  if p_day > (now() at time zone 'America/Sao_Paulo')::date then return false; end if;
  perform 1 from items
   where id = p_item and kind = 'habit' and deleted_at is null
     and is_member(space_id) and (owner_id = uid or visibility = 'shared')
     for share;
  if not found then return false; end if;
  insert into habit_checks (item_id, day, user_id, amount)
  values (p_item, p_day, uid, p_amount)
  on conflict (item_id, day, user_id) do update set amount = excluded.amount;
  return true;
end $$;

-- A meta ainda está atrás do ritmo no dia? Antes do começo, depois do fim ou já cumprida: não.
-- A mesma regra do ritmo está em packages/core/src/habit.ts (trackerProgress).
create function habit_tracker_behind(p_item items, p_user uuid, p_today date) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  target bigint := (p_item.data#>>'{tracker,target}')::bigint;
  first_day date := (p_item.data#>>'{tracker,start}')::date;
  last_day date := (p_item.data#>>'{tracker,end}')::date;
  together boolean := p_item.data#>>'{tracker,mode}' = 'joint' and p_item.visibility = 'shared';
  done bigint;
begin
  if p_today < first_day or p_today > last_day then return false; end if;
  select coalesce(sum(amount), 0) into done from habit_checks
   where item_id = p_item.id and day between first_day and last_day
     and (together or user_id = p_user);
  return done < target
     and done < (target * (p_today - first_day + 1)) / (last_day - first_day + 1);
end $$;

-- ---------- Lembretes: metas e as telas novas ----------
create or replace function enqueue_reminders(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare
  local_now timestamp := p_now at time zone 'America/Sao_Paulo';
  today date := local_now::date;
  hour int := extract(hour from local_now);
  day_end timestamptz := ((today + 1)::timestamp) at time zone 'America/Sao_Paulo';
  person record; prefs notification_settings; names text[]; due_today text[]; due_next text[]; body text;
begin
  for person in select distinct user_id as id from push_subscriptions loop
    prefs := notification_prefs(person.id);
    continue when not prefs.enabled;

    if hour >= prefs.reminder_hour then
      -- Contas: na véspera e no dia. A da casa avisa só quem paga.
      select
        array_agg(b.label order by b.title) filter (where b.due = today),
        array_agg(b.label order by b.title) filter (where b.due = today + 1)
        into due_today, due_next
        from (
          select i.title, (i.due_at at time zone 'America/Sao_Paulo')::date as due,
                 i.title || case when prefs.show_values
                   then ' (' || brl((i.data->>'amount_cents')::bigint) || ')' else '' end as label
            from items i
           where i.kind = 'bill' and i.done_at is null and i.deleted_at is null
             and not i.data ? 'income' and not i.data ? 'paused'
             and in_space(i.space_id, person.id)
             and (case when i.visibility = 'private' then i.owner_id = person.id
                       else i.data->>'payer' = person.id::text end)
        ) b
       where b.due in (today, today + 1);
      if due_today is not null or due_next is not null then
        body := concat_ws(' ',
          'Vence hoje: ' || list_names(due_today) || '.',
          'Vence amanhã: ' || list_names(due_next) || '.');
        perform queue_notification(person.id, 'bills', 'bills:' || today, 'Contas a pagar', body,
                                   '/dinheiro', day_end);
      end if;

      -- Tarefas do dia, inclusive os cuidados que se repetem. Com responsável, avisa só ele.
      select array_agg(i.title order by i.created_at) into names
        from items i
       where i.kind = 'task' and i.done_at is null and i.deleted_at is null
         and (i.due_at at time zone 'America/Sao_Paulo')::date = today
         and in_space(i.space_id, person.id)
         and (case when i.visibility = 'private' then i.owner_id = person.id
                   else coalesce(i.data->>'assignee', person.id::text) = person.id::text end);
      if names is not null then
        perform queue_notification(person.id, 'tasks', 'tasks:' || today, 'Tarefas de hoje',
          case when cardinality(names) = 1 then '1 tarefa para hoje: '
               else cardinality(names) || ' tarefas para hoje: ' end || list_names(names) || '.',
          '/tarefas', day_end);
      end if;
    end if;

    if hour >= prefs.habit_hour then
      select array_agg(i.title order by i.created_at) into names
        from items i
       where i.kind = 'habit' and i.deleted_at is null and in_space(i.space_id, person.id)
         and (i.visibility = 'shared' or i.owner_id = person.id)
         and not exists (select 1 from habit_checks h
                          where h.item_id = i.id and h.user_id = person.id and h.day = today)
         -- Com meta, lembra só quando está atrás do ritmo. Sem meta, vale a frequência.
         and case when i.data ? 'tracker' then habit_tracker_behind(i, person.id, today)
             else (not i.data ? 'weekdays' or jsonb_typeof(i.data->'weekdays') <> 'array'
                   or i.data->'weekdays' @> to_jsonb(extract(dow from today)::int))
                  -- Com "vezes por semana", para de lembrar quando a meta é cumprida.
                  and (i.data->>'times_per_week' is null or (
                        select count(*) from habit_checks h
                         where h.item_id = i.id and h.user_id = person.id
                           and h.day >= date_trunc('week', today)::date and h.day <= today
                      ) < (i.data->>'times_per_week')::int)
             end;
      if names is not null then
        perform queue_notification(person.id, 'habits', 'habits:' || today, 'Hábitos de hoje',
          'Ainda falta marcar: ' || list_names(names) || '.', '/habitos', day_end);
      end if;
    end if;
  end loop;
end $$;

-- ---------- Privilégios ----------
revoke all on function habit_tracker_behind from public, anon, authenticated;
revoke all on function set_habit_amount from public, anon;
grant execute on function set_habit_amount to authenticated;
