-- Aurevo: desafios de grupo e pausa de hábito na sequência do grupo.
--
-- Desafio: o dono do grupo marca uma meta por pessoa (treinos ou marcações de hábitos) num período de
-- até 60 dias. O andamento é calculado na tela a partir do que cada pessoa já escolheu mostrar
-- (group_feed): ninguém ganha acesso a mais nada.

-- A sequência de um hábito pausado não quebra no grupo (RN-140): o resumo agora traz a pausa.
create or replace function group_feed(p_space uuid, p_days int default 120) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  since date;
  result jsonb;
begin
  if not exists (select 1 from spaces where id = p_space and kind = 'group') or not is_member(p_space) then
    raise exception 'not_a_member';
  end if;
  since := today - least(greatest(coalesce(p_days, 120), 7), 400);

  select jsonb_build_object('today', today, 'members', coalesce(jsonb_agg(person order by joined), '[]'))
    into result
  from (
    select sm.joined_at as joined, jsonb_build_object(
      'member_id', sm.id,
      'name', sm.display_name,
      'is_me', sm.user_id = uid,
      'is_owner', sm.role = 'owner',
      'habits', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', i.id,
          'title', i.title,
          'weekdays', i.data->'weekdays',
          'times_per_week', i.data->'times_per_week',
          'tracker', i.data->'tracker',
          'pause', i.data->'pause',
          'days', coalesce((select jsonb_agg(c.day order by c.day) from habit_checks c
                             where c.item_id = i.id and c.user_id = sm.user_id and c.day >= since), '[]'),
          'done', case when jsonb_typeof(i.data->'tracker') = 'object' then
                    (select coalesce(sum(c.amount), 0) from habit_checks c
                      where c.item_id = i.id and c.user_id = sm.user_id
                        and c.day between (i.data->'tracker'->>'start')::date
                                      and (i.data->'tracker'->>'end')::date) end
        ) order by i.title)
        from group_habits g join items i on i.id = g.item_id
        where g.space_id = p_space and g.user_id = sm.user_id
          and i.deleted_at is null and i.kind = 'habit'), '[]'),
      'workouts_shared', coalesce(sh.enabled, false),
      'workouts', case when coalesce(sh.enabled, false) then coalesce((
        select jsonb_agg(jsonb_build_object(
          'day', (w.started_at at time zone 'America/Sao_Paulo')::date,
          'seconds', w.seconds,
          'sets', (select coalesce(sum(jsonb_array_length(e->'sets')), 0)
                     from jsonb_array_elements(w.exercises) e)
        ) order by w.started_at)
        from workout_logs w where w.owner_id = sm.user_id and w.started_at >= since::timestamptz), '[]')
        else '[]'::jsonb end
    ) as person
    from space_members sm
    left join space_shares sh on sh.space_id = sm.space_id and sh.user_id = sm.user_id and sh.key = 'workouts'
    where sm.space_id = p_space and sm.left_at is null and sm.user_id is not null
  ) people;
  return result;
end $$;

create table group_challenges (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  created_by uuid not null references profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 60),
  metric text not null check (metric in ('workouts', 'habit_marks')),
  -- Meta de cada pessoa no período.
  target int not null check (target between 1 and 200),
  start_day date not null check (start_day between date '2000-01-01' and date '2100-01-01'),
  end_day date not null,
  created_at timestamptz not null default now(),
  check (end_day >= start_day and end_day - start_day <= 59)
);
create index on group_challenges (space_id, end_day desc);

create function limit_group_challenges() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if (select count(*) from group_challenges where space_id = new.space_id) >= 10 then
    raise exception 'too_many_challenges' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function limit_group_challenges() from public, anon, authenticated;
create trigger group_challenges_limit before insert on group_challenges
  for each row execute function limit_group_challenges();

revoke all on group_challenges from anon, authenticated;
grant select, delete, insert (space_id, created_by, title, metric, target, start_day, end_day) on group_challenges to authenticated;
alter table group_challenges enable row level security;
create policy group_challenges_read on group_challenges for select using (is_member(space_id));
create policy group_challenges_owner_insert on group_challenges for insert with check (
  created_by = auth.uid()
  and exists (select 1 from spaces s where s.id = space_id and s.kind = 'group' and s.owner_id = auth.uid()));
create policy group_challenges_owner_delete on group_challenges for delete using (
  exists (select 1 from spaces s where s.id = space_id and s.kind = 'group' and s.owner_id = auth.uid()));
