-- Aurevo: Diário e Devocional (R10 da repaginação). Um texto por pessoa, por dia e por tipo:
-- "diary" é o diário; "devotional" é a reflexão do devocional. É só da pessoa: nada daqui vai para o
-- casal, a família ou os grupos. Apagar a conta apaga os textos (on delete cascade).
create table journal_entries (
  user_id uuid not null references profiles(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('diary', 'devotional')),
  body text not null check (char_length(btrim(body)) between 1 and 8000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day, kind)
);
revoke all on journal_entries from anon, authenticated;
grant select, insert, update, delete on journal_entries to authenticated;
alter table journal_entries enable row level security;

-- Só se escreve até hoje (uma fila sem internet pode chegar atrasada, mas ninguém escreve num dia
-- que ainda não veio). A reflexão do devocional só existe com o devocional ligado.
create policy journal_read on journal_entries for select using (user_id = (select auth.uid()));
create policy journal_insert on journal_entries for insert
  with check (
    user_id = (select auth.uid())
    and day <= (now() at time zone 'America/Sao_Paulo')::date
    and (kind = 'diary' or exists (select 1 from profiles p where p.id = (select auth.uid()) and p.devotional)));
create policy journal_update on journal_entries for update
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and day <= (now() at time zone 'America/Sao_Paulo')::date
    and (kind = 'diary' or exists (select 1 from profiles p where p.id = (select auth.uid()) and p.devotional)));
create policy journal_delete on journal_entries for delete using (user_id = (select auth.uid()));

create function touch_journal_entry() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger touch before update on journal_entries
  for each row execute function touch_journal_entry();

-- A versão dos dados da pessoa sobe a cada mudança, para os outros aparelhos atualizarem (RN-181).
create function bump_journal_entries() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform bump_versions(array[coalesce(new.user_id, old.user_id)]);
  return null;
end $$;
revoke all on function bump_journal_entries() from public, anon, authenticated;
create trigger bump after insert or update or delete on journal_entries
  for each row execute function bump_journal_entries();
