-- Aurevo: dias marcados de cada hábito (RN-041).
-- Uma linha por hábito e por dia: marcar de novo não conta duas vezes (RN-104).

create table habit_checks (
  item_id uuid not null references items(id) on delete cascade,
  day date not null,
  user_id uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  primary key (item_id, day)
);

revoke all on habit_checks from anon, authenticated;
grant select, insert, delete on habit_checks to authenticated;

alter table habit_checks enable row level security;

-- Vê os dias quem vê o hábito: a subconsulta passa pela RLS de items.
create policy habit_checks_read on habit_checks for select using (
  exists (select 1 from items i where i.id = item_id));

-- Só o dono marca e desmarca o próprio hábito.
create policy habit_checks_insert on habit_checks for insert with check (
  user_id = auth.uid() and exists (
    select 1 from items i
     where i.id = item_id and i.kind = 'habit' and i.owner_id = auth.uid()
       and i.deleted_at is null));
create policy habit_checks_delete on habit_checks for delete using (
  user_id = auth.uid() and exists (
    select 1 from items i where i.id = item_id and i.owner_id = auth.uid()));
