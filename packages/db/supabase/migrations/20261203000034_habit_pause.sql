-- Aurevo: pausa de hábito (férias, doença). Durante a pausa o hábito não vale, não aparece em Hoje,
-- não gera aviso e a sequência não quebra. Fica em data->'pause' = {"from": "AAAA-MM-DD", "to": "…"}.

create function habit_pause_is_valid(p_pause jsonb) returns boolean
language sql immutable as $$
  select coalesce(
    jsonb_typeof(p_pause) = 'object'
    and p_pause ?& array['from', 'to']
    and (select count(*) from jsonb_object_keys(p_pause)) = 2
    and jsonb_typeof(p_pause->'from') = 'string' and jsonb_typeof(p_pause->'to') = 'string'
    and p_pause->>'from' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and p_pause->>'to' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    and (p_pause->>'to')::date >= (p_pause->>'from')::date
    and (p_pause->>'to')::date - (p_pause->>'from')::date < 120, false)
$$;

alter table items add constraint habit_pause_is_valid check (
  not coalesce(data ? 'pause', false) or coalesce(kind = 'habit' and habit_pause_is_valid(data->'pause'), false));

-- O hábito está pausado neste dia?
create function habit_paused(p_data jsonb, p_day date) returns boolean
language sql immutable as $$
  select coalesce(habit_pause_is_valid(p_data->'pause')
    and p_day between (p_data->'pause'->>'from')::date and (p_data->'pause'->>'to')::date, false)
$$;

-- Lembrete por horário: não avisa durante a pausa.
create or replace function enqueue_habit_times(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare
  local_now timestamp := p_now at time zone 'America/Sao_Paulo';
  today date := local_now::date;
  found record;
begin
  for found in
    select i.owner_id as user_id, i.id, i.title, i.data->>'reminder' as at_time
      from items i
      join (select distinct user_id as id from push_subscriptions) p on p.id = i.owner_id
     where i.kind = 'habit' and i.data ? 'reminder' and i.deleted_at is null
       and not habit_paused(i.data, today)
       and local_now >= today + (i.data->>'reminder')::time
       and local_now <  today + (i.data->>'reminder')::time + interval '1 hour'
       and (not (i.data ? 'weekdays') or i.data->'weekdays' @> to_jsonb(extract(dow from today)::int))
       and (not (i.data ? 'tracker') or (
             (i.data->'tracker'->>'start')::date <= today and (i.data->'tracker'->>'end')::date >= today))
       and (i.data->>'times_per_week' is null or (
             select count(*) from habit_checks h
              where h.item_id = i.id and h.user_id = i.owner_id
                and h.day >= date_trunc('week', today)::date and h.day <= today
           ) < (i.data->>'times_per_week')::int)
       and not exists (select 1 from habit_checks h
                        where h.item_id = i.id and h.user_id = i.owner_id and h.day = today)
     order by (i.data->>'reminder'), i.title
  loop
    perform queue_notification(found.user_id, 'habits', 'habit-time:' || found.id || ':' || today,
      'Hábito das ' || time_label(found.at_time), found.title, '/hoje',
      ((today + 1)::timestamp) at time zone 'America/Sao_Paulo', found.id);
  end loop;
end $$;

-- O resumo do fim do dia ("ainda falta marcar") também ignora hábitos pausados. Em vez de repetir a
-- função inteira, troca só a linha que escolhe os hábitos, e falha se ela não for encontrada.
do $$
declare
  body text := pg_get_functiondef('enqueue_daily_reminders(timestamptz)'::regprocedure);
  anchor constant text := 'where i.kind = ''habit'' and i.deleted_at is null and in_space(i.space_id, person.id)';
  patched text;
begin
  patched := replace(body, anchor, anchor || ' and not habit_paused(i.data, today)');
  if patched = body then raise exception 'trecho do resumo de hábitos não encontrado'; end if;
  execute patched;
end $$;

revoke all on function enqueue_habit_times, enqueue_daily_reminders from public, anon, authenticated;
