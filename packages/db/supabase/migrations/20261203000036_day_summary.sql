-- Aurevo: resumo do fim do dia. Opcional (começa desligado): à hora escolhida, um aviso diz o que
-- foi feito hoje e o que vem amanhã. O texto é sempre positivo (RN-049): nada de "você deixou de".

alter table notification_settings
  add column day_summary_hour smallint check (day_summary_hour between 0 and 23);

alter table notifications drop constraint notifications_kind_check;
alter table notifications add constraint notifications_kind_check check (kind in
  ('bills','tasks','habits','missions','invites','settlements','assigned','activity','weekly','day'));

create or replace function notification_prefs(p_user uuid) returns notification_settings
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select s from notification_settings s where s.user_id = p_user),
    row(p_user, true, '{}'::text[], 22, 8, 9, 19, false, 0, 18, null)::notification_settings);
$$;

create function enqueue_day_summary(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare
  local_now timestamp := p_now at time zone 'America/Sao_Paulo';
  today date := local_now::date;
  person record; prefs notification_settings;
  done_tasks bigint; marks bigint; next_tasks bigint; next_bills bigint; parts text[];
begin
  for person in select distinct user_id as id from push_subscriptions loop
    prefs := notification_prefs(person.id);
    continue when not prefs.enabled or prefs.day_summary_hour is null
      or extract(hour from local_now) < prefs.day_summary_hour;

    select count(*) into done_tasks from items i
     where i.kind = 'task' and i.deleted_at is null and in_space(i.space_id, person.id)
       and (i.visibility = 'shared' or i.owner_id = person.id)
       and (i.done_at at time zone 'America/Sao_Paulo')::date = today;
    select count(*) into marks from habit_checks h join items i on i.id = h.item_id
     where h.user_id = person.id and i.deleted_at is null and h.day = today;
    select count(*) into next_tasks from items i
     where i.kind = 'task' and i.done_at is null and i.deleted_at is null
       and task_is_for(i, person.id)
       and (i.due_at at time zone 'America/Sao_Paulo')::date = today + 1;
    select count(*) into next_bills from items i
     where i.kind = 'bill' and i.done_at is null and i.deleted_at is null
       and not i.data ? 'income' and not i.data ? 'paused' and in_space(i.space_id, person.id)
       and (case when i.visibility = 'private' then i.owner_id = person.id
                 else i.data->>'payer' = person.id::text end)
       and (i.due_at at time zone 'America/Sao_Paulo')::date = today + 1;

    continue when done_tasks + marks + next_tasks + next_bills = 0;

    parts := '{}';
    if done_tasks + marks > 0 then
      parts := parts || ('Hoje: ' || concat_ws(' e ',
        case when done_tasks > 0 then counted(done_tasks, 'tarefa feita', 'tarefas feitas') end,
        case when marks > 0 then counted(marks, 'hábito marcado', 'hábitos marcados') end) || '.');
    end if;
    if next_tasks + next_bills > 0 then
      parts := parts || ('Amanhã: ' || concat_ws(' e ',
        case when next_tasks > 0 then counted(next_tasks, 'tarefa', 'tarefas') end,
        case when next_bills > 0 then counted(next_bills, 'conta', 'contas') end) || '.');
    end if;
    -- Vale só até meia-noite: um aviso segurado pelo silêncio não chega no dia seguinte falando de "hoje".
    perform queue_notification(person.id, 'day', 'day:' || today, 'Seu dia',
      array_to_string(parts, ' '), '/hoje', ((today + 1)::timestamp) at time zone 'America/Sao_Paulo');
  end loop;
end $$;

-- O agendador continua chamando enqueue_reminders; o resumo do dia entra na conta.
create or replace function enqueue_reminders(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform enqueue_habit_times(p_now);
  perform enqueue_reminders_base(p_now);
  perform enqueue_day_summary(p_now);
end $$;

revoke all on function enqueue_day_summary, enqueue_reminders from public, anon, authenticated;
