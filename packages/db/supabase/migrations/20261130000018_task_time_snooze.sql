-- Aurevo: horário nas tarefas, com aviso na hora marcada.

-- data->>'time': "HH:MM". O prazo (due_at) já fica nesse horário.
alter table items add constraint task_time_is_valid check (
  not coalesce(data ? 'time', false) or coalesce(
    kind = 'task' and due_at is not null and jsonb_typeof(data->'time') = 'string'
    and data->>'time' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$', false));

-- A próxima repetição nasce no mesmo horário. Sem horário, continua ao meio-dia.
create or replace function next_task_due(p_due timestamptz, p_data jsonb, p_done timestamptz)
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
  return (next_day + coalesce((p_data->>'time')::time, time '12:00')) at time zone 'America/Sao_Paulo';
end $$;

-- "15:00" vira "15h"; "15:30" vira "15h30".
create function time_label(p_time text) returns text
language sql immutable set search_path = public as $$
  select split_part(p_time, ':', 1)::int || 'h'
         || case split_part(p_time, ':', 2) when '00' then '' else split_part(p_time, ':', 2) end;
$$;

-- A tarefa é com esta pessoa: a "Só você" é de quem criou; a compartilhada, de quem está com a
-- vez ou, sem responsável, de todos.
create function task_is_for(p_item items, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select in_space(p_item.space_id, p_user)
     and case when p_item.visibility = 'private' then p_item.owner_id = p_user
              else coalesce(p_item.data->>'assignee', p_user::text) = p_user::text end;
$$;

-- Aviso na hora marcada. A chave leva o instante: adiada ou remarcada, avisa de novo.
create function task_time_key(p_item uuid, p_due timestamptz) returns text
language sql immutable set search_path = public as $$
  select 'task-time:' || p_item || ':' || extract(epoch from p_due)::bigint;
$$;

create function enqueue_task_times(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare found record;
begin
  for found in
    select p.id as user_id, i.id, i.title, i.due_at, i.data->>'time' as at_time
      from items i
      join (select distinct user_id as id from push_subscriptions) p on task_is_for(i, p.id)
     where i.kind = 'task' and i.data ? 'time' and i.done_at is null and i.deleted_at is null
       -- Só o que acabou de chegar: quem ativa os avisos depois não recebe o que já passou.
       and i.due_at <= p_now and i.due_at > p_now - interval '1 hour'
     order by i.due_at
  loop
    -- Com silêncio no horário, o aviso espera ele terminar.
    perform queue_notification(found.user_id, 'tasks', task_time_key(found.id, found.due_at),
      'Tarefa das ' || time_label(found.at_time), found.title, '/tarefas',
      found.due_at + interval '12 hours', found.id);
  end loop;
end $$;

create or replace function enqueue_reminders(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare
  local_now timestamp := p_now at time zone 'America/Sao_Paulo';
  today date := local_now::date;
  hour int := extract(hour from local_now);
  day_end timestamptz := ((today + 1)::timestamp) at time zone 'America/Sao_Paulo';
  person record; prefs notification_settings; names text[]; due_today text[]; due_next text[]; body text;
begin
  perform enqueue_task_times(p_now);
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

      -- Tarefas do dia, inclusive os cuidados que se repetem. Com horário, ele aparece junto.
      select array_agg(
               i.title || coalesce(' (' || time_label(i.data->>'time') || ')', '')
               order by i.data->>'time' nulls last, i.created_at) into names
        from items i
       where i.kind = 'task' and i.done_at is null and i.deleted_at is null
         and (i.due_at at time zone 'America/Sao_Paulo')::date = today
         and task_is_for(i, person.id);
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

-- Um aviso de horário que ficou esperando não sai se a tarefa foi concluída, excluída ou adiada.
create or replace function deliverable_notifications(p_now timestamptz) returns setof uuid
language sql stable security definer set search_path = public as $$
  select n.id
    from notifications n
   cross join lateral notification_prefs(n.user_id) p
   cross join lateral (select extract(hour from p_now at time zone 'America/Sao_Paulo')::int as h) t
   where n.sent_at is null and n.expires_at > p_now and n.attempts < 3
     and (n.claimed_at is null or n.claimed_at < p_now - interval '10 minutes')
     and p.enabled and not n.kind = any(p.types_off)
     and not (case when p.quiet_start = p.quiet_end then false
                   when p.quiet_start < p.quiet_end then t.h >= p.quiet_start and t.h < p.quiet_end
                   else t.h >= p.quiet_start or t.h < p.quiet_end end)
     and exists (select 1 from push_subscriptions s where s.user_id = n.user_id)
     -- Missão já decidida ou desmarcada não precisa mais de aviso.
     and (n.kind <> 'missions' or exists (
            select 1 from mission_checks c where c.mission_id = n.ref and c.status = 'pending'))
     and (n.kind <> 'settlements' or exists (
            select 1 from couple_settlements c where c.id = n.ref and c.undone_at is null))
     and (n.kind <> 'tasks' or n.ref is null or exists (
            select 1 from items i
             where i.id = n.ref and i.done_at is null and i.deleted_at is null
               and n.dedupe_key = task_time_key(i.id, i.due_at)
               and task_is_for(i, n.user_id)))
   order by n.created_at;
$$;

revoke all on function time_label, task_is_for, task_time_key, enqueue_task_times
  from public, anon, authenticated;

-- De 15 em 15 minutos, um "ligar às 15h10" chegaria tarde. O agendador passa a rodar a cada 5:
-- continua só no banco e só chama o app quando há o que enviar (não existe no banco dos testes).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('aurevo-avisos', '*/5 * * * *', 'select public.dispatch_tick()');
  end if;
end $$;
