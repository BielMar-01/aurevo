-- Aurevo: Dia do casal. Todo dia o app mostra uma frase, uma pergunta e uma tarefa para os dois
-- (o texto vem do app, pela data). Aqui ficam só as marcações de "feito", uma por pessoa e por
-- parte: cada um marca o seu, e o outro vê se já marcou. Só em espaço de Casal.
create table couple_day_marks (
  space_id uuid not null references spaces(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  day date not null,
  part text not null check (part in ('phrase', 'question', 'task')),
  created_at timestamptz not null default now(),
  primary key (space_id, user_id, day, part)
);
create index on couple_day_marks (user_id);
revoke all on couple_day_marks from anon, authenticated;
grant select, insert, delete on couple_day_marks to authenticated;
alter table couple_day_marks enable row level security;

-- Quem está no casal vê as marcações dos dois.
create policy couple_day_read on couple_day_marks for select using (is_member(space_id));
-- Cada um marca só as suas, no próprio Casal, de hoje até 7 dias atrás (uma fila sem internet pode
-- chegar atrasada, mas ninguém marca um dia que ainda não veio).
create policy couple_day_insert on couple_day_marks for insert
  with check (
    user_id = auth.uid()
    and is_member(space_id)
    and exists (select 1 from spaces s where s.id = space_id and s.kind = 'couple')
    and day <= (now() at time zone 'America/Sao_Paulo')::date
    and day >= (now() at time zone 'America/Sao_Paulo')::date - 7);
create policy couple_day_delete on couple_day_marks for delete using (user_id = auth.uid());

-- A versão dos dados sobe para os dois, para o outro aparelho e a outra pessoa verem (RN-181).
create function bump_couple_day() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform bump_versions(array(
    select user_id from space_members
     where space_id = coalesce(new.space_id, old.space_id) and left_at is null and user_id is not null));
  return null;
end $$;
revoke all on function bump_couple_day() from public, anon, authenticated;
create trigger bump after insert or delete on couple_day_marks
  for each row execute function bump_couple_day();
