-- Aurevo: os dias em que a pessoa fez o devocional, para a ofensiva (sequência de dias seguidos).
-- Só dela, só com o devocional ligado, e só de hoje até 30 dias atrás (uma fila sem internet pode
-- chegar atrasada, mas ninguém marca um dia que ainda não veio).
create table devotional_days (
  user_id uuid not null references profiles(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
revoke all on devotional_days from anon, authenticated;
grant select, insert, delete on devotional_days to authenticated;
alter table devotional_days enable row level security;

create policy devotional_days_read on devotional_days for select using (user_id = auth.uid());
create policy devotional_days_insert on devotional_days for insert
  with check (
    user_id = auth.uid()
    and exists (select 1 from profiles p where p.id = auth.uid() and p.devotional)
    and day <= (now() at time zone 'America/Sao_Paulo')::date
    and day >= (now() at time zone 'America/Sao_Paulo')::date - 30);
create policy devotional_days_delete on devotional_days for delete using (user_id = auth.uid());

-- A versão dos dados da pessoa sobe a cada mudança, para os outros aparelhos atualizarem (RN-181).
create function bump_devotional_days() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform bump_versions(array[coalesce(new.user_id, old.user_id)]);
  return null;
end $$;
revoke all on function bump_devotional_days() from public, anon, authenticated;
create trigger bump after insert or delete on devotional_days
  for each row execute function bump_devotional_days();
