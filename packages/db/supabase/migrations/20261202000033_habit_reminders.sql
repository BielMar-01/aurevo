-- Aurevo: lembrete por hábito. A pessoa escolhe um horário e, com os avisos ligados, recebe um
-- aviso nesse horário nos dias em que o hábito vale e ainda não foi marcado.

-- data->>'reminder': "HH:MM". Só hábito tem lembrete.
alter table items add constraint habit_reminder_is_valid check (
  not coalesce(data ? 'reminder', false) or coalesce(
    kind = 'habit' and jsonb_typeof(data->'reminder') = 'string'
    and data->>'reminder' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$', false));

-- Um aviso por hábito e por dia, na hora marcada (com até 1 hora de tolerância, como nas tarefas).
-- Para de lembrar quando o dia já foi marcado, quando a meta da semana já foi cumprida e fora do
-- período de uma meta com prazo. Quem ativa os avisos depois não recebe o que já passou.
create function enqueue_habit_times(p_now timestamptz) returns void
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

-- O resumo de sempre continua; os lembretes por hábito vêm antes dele.
alter function enqueue_reminders(timestamptz) rename to enqueue_reminders_base;
create function enqueue_reminders(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform enqueue_habit_times(p_now);
  perform enqueue_reminders_base(p_now);
end $$;

revoke all on function enqueue_habit_times, enqueue_reminders_base, enqueue_reminders
  from public, anon, authenticated;
