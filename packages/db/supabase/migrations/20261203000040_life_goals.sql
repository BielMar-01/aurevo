-- Aurevo: metas de vida. Uma meta junta tarefas e hábitos da própria pessoa e, se quiser, um valor
-- a juntar. É só da pessoa: não aparece para ninguém.

create table life_goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  why text check (why is null or char_length(why) <= 300),
  target_day date check (target_day is null or target_day between date '2000-01-01' and date '2100-01-01'),
  money_target_cents bigint check (money_target_cents is null or money_target_cents between 1 and 100000000000),
  money_saved_cents bigint not null default 0 check (money_saved_cents between 0 and 100000000000),
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index on life_goals (owner_id, created_at);

create table life_goal_items (
  goal_id uuid not null references life_goals(id) on delete cascade,
  item_id uuid not null references items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (goal_id, item_id)
);
create index on life_goal_items (item_id);

-- Tetos: 30 metas por pessoa e 30 ligações por meta (a tela fica leve para todos).
create function life_goal_limits() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_table_name = 'life_goals' then
    if (select count(*) from life_goals where owner_id = new.owner_id) >= 30 then
      raise exception 'limite de metas' using errcode = '23514';
    end if;
  elsif (select count(*) from life_goal_items where goal_id = new.goal_id) >= 30 then
    raise exception 'limite de itens da meta' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function life_goal_limits() from public, anon, authenticated;
create trigger life_goals_limit before insert on life_goals for each row execute function life_goal_limits();
create trigger life_goal_items_limit before insert on life_goal_items for each row execute function life_goal_limits();

revoke all on life_goals, life_goal_items from anon, authenticated;
grant select, delete, insert (owner_id, title, why, target_day, money_target_cents),
  update (title, why, target_day, money_target_cents, money_saved_cents, done_at) on life_goals to authenticated;
grant select, delete, insert (goal_id, item_id) on life_goal_items to authenticated;
alter table life_goals enable row level security;
alter table life_goal_items enable row level security;
create policy life_goals_own on life_goals for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
-- Só liga itens que a pessoa enxerga (a RLS de items vale dentro da consulta).
create policy life_goal_items_own on life_goal_items for all
  using (exists (select 1 from life_goals g where g.id = goal_id and g.owner_id = auth.uid()))
  with check (
    exists (select 1 from life_goals g where g.id = goal_id and g.owner_id = auth.uid())
    and exists (select 1 from items i where i.id = item_id and i.deleted_at is null)
  );
