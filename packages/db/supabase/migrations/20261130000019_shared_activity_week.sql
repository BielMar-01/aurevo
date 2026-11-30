-- Aurevo: uso a dois. Histórico do que é compartilhado, avisos do que as outras pessoas fizeram e
-- resumo da semana.

-- ---------- Histórico ----------
-- Só o que está compartilhado no Casal ou na Família. "Só você" nunca entra. Entradas e saídas
-- da conta não são registradas.
create table activity_log (
  id bigint generated always as identity primary key,
  space_id uuid not null references spaces(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,     -- nulo = "ex-membro"
  action text not null check (action in
    ('created','shared','assigned','done','reopened','deleted','checked')),
  kind text not null check (kind in ('task','habit','list_item','bill','list')),
  ref uuid not null,                                            -- o item ou a lista
  title text not null,
  list text,                                                    -- num item de lista, qual lista
  target_id uuid references profiles(id) on delete set null,    -- com quem a tarefa ficou
  day date,                                                     -- o dia marcado num hábito
  at timestamptz not null default now()
);
create index on activity_log (space_id, at desc);
create index on activity_log (ref);
create index on activity_log (actor_id);
revoke all on activity_log from anon, authenticated;
grant select on activity_log to authenticated;
alter table activity_log enable row level security;
create policy activity_members on activity_log for select using (is_member(space_id));

create function is_shared_home(p_space uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from spaces where id = p_space and kind <> 'personal');
$$;

create function log_item_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  was boolean; is_now boolean; taker uuid;
  item_kind text;
begin
  if tg_op = 'DELETE' then
    delete from activity_log where ref = old.id;
    return null;
  end if;
  item_kind := new.kind::text;
  if item_kind not in ('task','habit','list_item','bill') then return null; end if;
  is_now := new.visibility = 'shared' and is_shared_home(new.space_id);
  was := tg_op = 'UPDATE' and old.visibility = 'shared' and is_shared_home(old.space_id);

  -- Quem deixa de ver não continua lendo sobre o item, nem para quem fez.
  if was and (not is_now or new.space_id <> old.space_id) then
    delete from activity_log where ref = new.id and space_id = old.space_id;
    was := false;
  end if;
  -- Sem sessão é o sistema; na exclusão da conta, nada de novo é registrado.
  if not is_now or uid is null or coalesce(current_setting('aurevo.erasing', true), '') = 'on' then
    return null;
  end if;
  taker := case when item_kind = 'task' and new.data->>'assignee' <> uid::text
                then (new.data->>'assignee')::uuid end;

  if tg_op = 'INSERT' then
    -- A próxima de uma repetição não é novidade; a vez que passa para outra pessoa é.
    if new.previous_task_id is not null then
      if taker is not null then
        insert into activity_log (space_id, actor_id, action, kind, ref, title, target_id)
        values (new.space_id, uid, 'assigned', item_kind, new.id, new.title, taker);
      end if;
    else
      insert into activity_log (space_id, actor_id, action, kind, ref, title, list, target_id)
      values (new.space_id, uid, 'created', item_kind, new.id, new.title,
              new.data->>'list', taker);
    end if;
    return null;
  end if;

  if not was then
    -- Os itens de uma lista criada mudam junto com ela: basta o registro da lista.
    if not (item_kind = 'list_item'
            and new.data->>'list' not in ('market','house','wishes')) then
      insert into activity_log (space_id, actor_id, action, kind, ref, title, list, target_id)
      values (new.space_id, uid, 'shared', item_kind, new.id, new.title,
              new.data->>'list', taker);
    end if;
    return null;
  end if;

  if new.deleted_at is not null and old.deleted_at is null then
    -- Apagar a lista inteira já tem o próprio registro.
    if not (item_kind = 'list_item'
            and coalesce(current_setting('aurevo.deleting_list', true), '') = new.data->>'list') then
      insert into activity_log (space_id, actor_id, action, kind, ref, title, list)
      values (new.space_id, uid, 'deleted', item_kind, new.id, new.title, new.data->>'list');
    end if;
  elsif new.deleted_at is null and old.deleted_at is not null then
    -- Exclusão desfeita: some do histórico como se não tivesse acontecido.
    delete from activity_log where ref = new.id and action = 'deleted';
  end if;

  if new.done_at is not null and old.done_at is null then
    insert into activity_log (space_id, actor_id, action, kind, ref, title, list)
    values (new.space_id, uid, 'done', item_kind, new.id, new.title, new.data->>'list');
  elsif new.done_at is null and old.done_at is not null then
    -- Desmarcar logo em seguida é corrigir um toque errado.
    delete from activity_log
     where ref = new.id and action = 'done' and actor_id = uid and at > now() - interval '10 minutes';
    if not found then
      insert into activity_log (space_id, actor_id, action, kind, ref, title, list)
      values (new.space_id, uid, 'reopened', item_kind, new.id, new.title, new.data->>'list');
    end if;
  end if;

  if taker is not null and new.data->>'assignee' is distinct from old.data->>'assignee' then
    insert into activity_log (space_id, actor_id, action, kind, ref, title, target_id)
    values (new.space_id, uid, 'assigned', item_kind, new.id, new.title, taker);
  end if;
  return null;
end $$;
create trigger items_log after insert or update or delete on items
  for each row execute function log_item_activity();

create function log_list_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); was boolean; is_now boolean; what text;
begin
  if tg_op = 'DELETE' then
    delete from activity_log where ref = old.id;
    return null;
  end if;
  is_now := is_shared_home(new.space_id);
  was := tg_op = 'UPDATE' and is_shared_home(old.space_id);
  if was and (not is_now or new.space_id <> old.space_id) then
    delete from activity_log where ref = new.id and space_id = old.space_id;
    was := false;
  end if;
  if not is_now or uid is null or coalesce(current_setting('aurevo.erasing', true), '') = 'on' then
    return null;
  end if;
  what := case when tg_op = 'INSERT' then 'created'
               when not was then 'shared'
               when new.deleted_at is not null and old.deleted_at is null then 'deleted' end;
  if what is not null then
    insert into activity_log (space_id, actor_id, action, kind, ref, title)
    values (new.space_id, uid, what, 'list', new.id, new.name);
  end if;
  return null;
end $$;
create trigger lists_log after insert or update or delete on lists
  for each row execute function log_list_activity();

-- Marcar hoje num hábito compartilhado. Dias passados preenchidos depois não entram.
create function log_check_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); habit items%rowtype;
begin
  if tg_op = 'DELETE' then
    delete from activity_log
     where ref = old.item_id and action = 'checked' and actor_id = old.user_id and day = old.day;
    return null;
  end if;
  if uid is null or new.day <> (now() at time zone 'America/Sao_Paulo')::date then return null; end if;
  select * into habit from items where id = new.item_id;
  if habit.visibility = 'shared' and is_shared_home(habit.space_id) then
    insert into activity_log (space_id, actor_id, action, kind, ref, title, day)
    values (habit.space_id, uid, 'checked', 'habit', habit.id, habit.title, new.day);
  end if;
  return null;
end $$;
create trigger habit_checks_log after insert or delete on habit_checks
  for each row execute function log_check_activity();

-- ---------- Preferências ----------
alter table notification_settings drop constraint notification_settings_types_off_check;
alter table notification_settings
  add constraint notification_settings_types_off_check check (types_off <@
    array['bills','tasks','habits','missions','invites','settlements','assigned','activity','weekly']),
  add column weekly_day smallint not null default 0 check (weekly_day between 0 and 6),
  add column weekly_hour smallint not null default 18 check (weekly_hour between 0 and 23);
alter table notifications drop constraint notifications_kind_check;
alter table notifications add constraint notifications_kind_check check (kind in
  ('bills','tasks','habits','missions','invites','settlements','assigned','activity','weekly'));

create or replace function notification_prefs(p_user uuid) returns notification_settings
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select s from notification_settings s where s.user_id = p_user),
    row(p_user, true, '{}'::text[], 22, 8, 9, 19, false, 0, 18)::notification_settings);
$$;

create function is_quiet(p_prefs notification_settings, p_now timestamptz) returns boolean
language sql immutable set search_path = public as $$
  select case when p_prefs.quiet_start = p_prefs.quiet_end then false
              when p_prefs.quiet_start < p_prefs.quiet_end then t.h >= p_prefs.quiet_start and t.h < p_prefs.quiet_end
              else t.h >= p_prefs.quiet_start or t.h < p_prefs.quiet_end end
    from (select extract(hour from p_now at time zone 'America/Sao_Paulo')::int as h) t;
$$;

-- "1 tarefa", "3 tarefas".
create function counted(p_count bigint, p_one text, p_many text) returns text
language sql immutable set search_path = public as $$
  select p_count || ' ' || case when p_count = 1 then p_one else p_many end;
$$;

-- ---------- O que as outras pessoas fizeram ----------
-- Até onde cada pessoa já foi avisada sobre cada autor.
create table activity_cursor (
  user_id uuid not null references profiles(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  actor_id uuid not null references profiles(id) on delete cascade,
  last_id bigint not null,
  primary key (user_id, space_id, actor_id)
);
revoke all on activity_cursor from anon, authenticated;
alter table activity_cursor enable row level security;

-- Junta as novidades de uma pessoa num aviso só, depois de um tempo sem novidade (3 min) ou, se
-- ela não parar, 15 min depois da primeira. O que foi desfeito já saiu do histórico.
create function enqueue_activity(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare
  person record; prefs notification_settings; batch record;
  mine text[]; parts text[]; line record; only_url text; urls text[];
  space_label text; anchor text; author text; expires timestamptz := p_now + interval '12 hours';
begin
  for person in select distinct user_id as id from push_subscriptions loop
    prefs := notification_prefs(person.id);
    -- No silêncio, as novidades esperam e saem juntas quando ele termina.
    continue when not prefs.enabled or is_quiet(prefs, p_now);

    for batch in
      select a.space_id, a.actor_id, max(a.id) as last_id,
             coalesce(c.last_id, 0) as seen
        from activity_log a
        join space_members m on m.space_id = a.space_id and m.user_id = person.id and m.left_at is null
        left join activity_cursor c
          on c.user_id = person.id and c.space_id = a.space_id and c.actor_id = a.actor_id
       where a.actor_id <> person.id and a.id > coalesce(c.last_id, 0)
         and a.at > greatest(p_now - interval '24 hours', m.joined_at - interval '1 second')
       group by a.space_id, a.actor_id, c.last_id
      having max(a.at) <= p_now - interval '3 minutes' or min(a.at) <= p_now - interval '15 minutes'
    loop
      select s.display_name, case sp.kind when 'family' then 'Família' else 'Casal' end,
             case sp.kind when 'family' then '#familia' else '#casal' end
        into author, space_label, anchor
        from spaces sp
        left join space_members s on s.space_id = sp.id and s.user_id = batch.actor_id
       where sp.id = batch.space_id limit 1;
      author := coalesce(author, 'Alguém');

      -- Tarefas deixadas com a pessoa, que continuam abertas e com ela.
      select array_agg(i.title order by i.created_at) into mine
        from items i
       where i.deleted_at is null and i.done_at is null and i.visibility = 'shared'
         and i.space_id = batch.space_id and i.data->>'assignee' = person.id::text
         and exists (select 1 from activity_log a
                      where a.ref = i.id and a.actor_id = batch.actor_id and a.target_id = person.id
                        and a.id > batch.seen and a.id <= batch.last_id);
      if mine is not null then
        perform queue_notification(person.id, 'assigned',
          'assigned:' || batch.space_id || ':' || batch.actor_id || ':' || batch.last_id,
          author || ' deixou ' || case when cardinality(mine) = 1 then 'uma tarefa'
                                       else cardinality(mine) || ' tarefas' end || ' com você',
          list_names(mine) || '.', '/tarefas', expires);
      end if;

      parts := '{}'; urls := '{}';
      -- O que entrou nas listas e ainda não foi marcado.
      for line in
        select case i.data->>'list' when 'market' then 'no Mercado' when 'house' then 'em Casa'
                 when 'wishes' then 'em Desejos'
                 else 'na lista ' || coalesce(
                        (select l.name from lists l where l.id::text = i.data->>'list'), 'compartilhada')
               end as place,
               array_agg(i.title order by i.created_at) as titles
          from items i
         where i.kind = 'list_item' and i.deleted_at is null and i.done_at is null
           and i.space_id = batch.space_id and i.visibility = 'shared'
           and exists (select 1 from activity_log a
                        where a.ref = i.id and a.actor_id = batch.actor_id
                          and a.action in ('created','shared')
                          and a.id > batch.seen and a.id <= batch.last_id)
         group by 1 order by 1
      loop
        parts := parts || ('Pôs ' || line.place || ': ' || list_names(line.titles) || '.');
        urls := urls || ('/listas' || anchor);
      end loop;

      for line in
        select g.label_one, g.label_many, g.url, array_agg(g.title order by g.first_id) as titles
          from (
            select case when a.action = 'done' then 3
                        when a.kind = 'task' then 1 when a.kind = 'habit' then 2 else 4 end as ord,
                   case when a.action = 'done' then 'Concluiu' when a.kind = 'task' then 'Tarefa nova'
                        when a.kind = 'habit' then 'Hábito novo' else 'Lista nova' end as label_one,
                   case when a.action = 'done' then 'Concluiu' when a.kind = 'task' then 'Tarefas novas'
                        when a.kind = 'habit' then 'Hábitos novos' else 'Listas novas' end as label_many,
                   case a.kind when 'habit' then '/habitos' when 'list' then '/listas' || anchor
                        else '/tarefas' end as url,
                   a.ref, max(a.title) as title, min(a.id) as first_id
              from activity_log a
             where a.space_id = batch.space_id and a.actor_id = batch.actor_id
               and a.id > batch.seen and a.id <= batch.last_id
               and (
                 -- Nova e sem responsável: com responsável, avisa só quem recebeu.
                 (a.action in ('created','shared') and a.kind = 'task' and exists (
                    select 1 from items i where i.id = a.ref and i.deleted_at is null
                       and i.done_at is null and not i.data ? 'assignee'))
                 or (a.action = 'done' and a.kind = 'task' and exists (
                    select 1 from items i where i.id = a.ref and i.deleted_at is null
                       and i.done_at is not null))
                 or (a.action in ('created','shared') and a.kind = 'habit' and exists (
                    select 1 from items i where i.id = a.ref and i.deleted_at is null))
                 or (a.action in ('created','shared') and a.kind = 'list' and exists (
                    select 1 from lists l where l.id = a.ref and l.deleted_at is null)))
             group by 1, 2, 3, 4, a.ref
          ) g
         group by g.ord, g.label_one, g.label_many, g.url order by g.ord
      loop
        parts := parts || (case when cardinality(line.titles) = 1 then line.label_one
                                else line.label_many end || ': ' || list_names(line.titles) || '.');
        urls := urls || line.url;
      end loop;

      if cardinality(parts) > 0 then
        -- Tudo do mesmo lugar abre nele; misturado, abre o histórico.
        select case when count(distinct u) = 1 then min(u) else '/espacos/atividade' end
          into only_url from unnest(urls) u;
        perform queue_notification(person.id, 'activity',
          'activity:' || batch.space_id || ':' || batch.actor_id || ':' || batch.last_id,
          author || ' · ' || space_label, array_to_string(parts, ' '), only_url, expires);
      end if;

      insert into activity_cursor (user_id, space_id, actor_id, last_id)
      values (person.id, batch.space_id, batch.actor_id, batch.last_id)
      on conflict (user_id, space_id, actor_id) do update set last_id = excluded.last_id;
    end loop;
  end loop;
end $$;

-- ---------- Resumo da semana ----------
create function enqueue_weekly(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare
  local_now timestamp := p_now at time zone 'America/Sao_Paulo';
  today date := local_now::date;
  person record; prefs notification_settings;
  done_tasks bigint; marks bigint; next_tasks bigint; next_bills bigint;
  goals_on bigint; goals_behind bigint; parts text[];
begin
  for person in select distinct user_id as id from push_subscriptions loop
    prefs := notification_prefs(person.id);
    continue when not prefs.enabled or extract(dow from today) <> prefs.weekly_day
      or extract(hour from local_now) < prefs.weekly_hour;

    -- O que a pessoa enxerga: o dela e o compartilhado dos espaços em que está.
    select count(*) into done_tasks from items i
     where i.kind = 'task' and i.deleted_at is null and in_space(i.space_id, person.id)
       and (i.visibility = 'shared' or i.owner_id = person.id)
       and (i.done_at at time zone 'America/Sao_Paulo')::date between today - 6 and today;
    select count(*) into marks from habit_checks h join items i on i.id = h.item_id
     where h.user_id = person.id and i.deleted_at is null and h.day between today - 6 and today;
    select count(*) into next_tasks from items i
     where i.kind = 'task' and i.done_at is null and i.deleted_at is null
       and task_is_for(i, person.id)
       and (i.due_at at time zone 'America/Sao_Paulo')::date between today + 1 and today + 7;
    select count(*) into next_bills from items i
     where i.kind = 'bill' and i.done_at is null and i.deleted_at is null
       and not i.data ? 'income' and not i.data ? 'paused' and in_space(i.space_id, person.id)
       and (case when i.visibility = 'private' then i.owner_id = person.id
                 else i.data->>'payer' = person.id::text end)
       and (i.due_at at time zone 'America/Sao_Paulo')::date between today + 1 and today + 7;
    select count(*) filter (where not habit_tracker_behind(i, person.id, today)),
           count(*) filter (where habit_tracker_behind(i, person.id, today))
      into goals_on, goals_behind from items i
     where i.kind = 'habit' and i.deleted_at is null and i.data ? 'tracker'
       and in_space(i.space_id, person.id)
       and (i.visibility = 'shared' or i.owner_id = person.id)
       and today between (i.data#>>'{tracker,start}')::date and (i.data#>>'{tracker,end}')::date;

    continue when done_tasks + marks + next_tasks + next_bills + goals_on + goals_behind = 0;

    parts := array['Últimos 7 dias: ' || counted(done_tasks, 'tarefa feita', 'tarefas feitas')
      || ' e ' || counted(marks, 'marcação de hábito', 'marcações de hábitos') || '.'];
    if next_tasks + next_bills > 0 then
      parts := parts || ('Próximos 7 dias: ' || concat_ws(' e ',
        case when next_tasks > 0 then counted(next_tasks, 'tarefa', 'tarefas') end,
        case when next_bills > 0 then counted(next_bills, 'conta', 'contas') end) || '.');
    end if;
    -- O texto é sempre positivo (RN-049).
    if goals_on + goals_behind > 0 then
      parts := parts || ('Metas: ' || concat_ws(' e ',
        case when goals_on > 0 then goals_on || ' no ritmo' end,
        case when goals_behind > 0 then goals_behind || ' para retomar' end) || '.');
    end if;
    perform queue_notification(person.id, 'weekly', 'weekly:' || today, 'Seu resumo da semana',
      array_to_string(parts, ' '), '/resumo',
      ((today + 1)::timestamp + interval '12 hours') at time zone 'America/Sao_Paulo');
  end loop;
end $$;

-- O agendador e a entrega continuam chamando enqueue_reminders.
alter function enqueue_reminders(timestamptz) rename to enqueue_daily_reminders;
create function enqueue_reminders(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform enqueue_daily_reminders(p_now);
  perform enqueue_activity(p_now);
  perform enqueue_weekly(p_now);
  -- O histórico guarda 90 dias.
  delete from activity_log where at < p_now - interval '90 days';
end $$;

revoke all on function is_shared_home, log_item_activity, log_list_activity, log_check_activity,
  is_quiet, counted, enqueue_activity, enqueue_weekly, enqueue_daily_reminders, enqueue_reminders
  from public, anon, authenticated;
