-- Aurevo: respostas escritas do Dia do casal (RN-213). A pergunta do dia pode ter uma resposta de
-- cada pessoa, em texto curto. Só quem está no Casal lê.
--
-- Regra de privacidade, garantida aqui e não pela tela: cada um lê a própria resposta, e a do outro
-- só depois de ter escrito a sua naquele dia. Assim ninguém responde por influência da resposta do
-- outro, e a resposta do outro não fica à vista de quem não quis participar.
--
-- Quem sai do Casal (por conta própria, removido pelo dono ou excluindo a conta) tem as respostas
-- apagadas: foram escritas para os dois, e não ficam com quem continua.

create table couple_day_answers (
  space_id uuid not null references spaces(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  day date not null,
  answer text not null check (length(trim(answer)) between 1 and 500),
  updated_at timestamptz not null default now(),
  primary key (space_id, user_id, day)
);
create index on couple_day_answers (user_id);
-- Só se lê (pela RLS); quem grava é a função.
revoke all on couple_day_answers from anon, authenticated;
grant select on couple_day_answers to authenticated;
alter table couple_day_answers enable row level security;

-- A pessoa já respondeu naquele dia? Função à parte para a policy não consultar a própria tabela
-- (isso daria recursão infinita).
create function answered_couple_day(p_space uuid, p_day date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from couple_day_answers
                  where space_id = p_space and user_id = auth.uid() and day = p_day);
$$;
revoke all on function answered_couple_day from public, anon;
grant execute on function answered_couple_day to authenticated;

create policy couple_answers_read on couple_day_answers for select using (
  user_id = (select auth.uid())
  or (space_id in (select member_space_ids()) and answered_couple_day(space_id, day)));

-- Grava, troca ou apaga (resposta vazia ou nula) a resposta da própria pessoa. Vale de hoje até 7
-- dias atrás, como as marcações (uma fila sem internet pode chegar atrasada); ninguém responde um
-- dia que ainda não veio. Reenviar a mesma resposta dá o mesmo resultado.
create function set_couple_answer(p_space uuid, p_day date, p_answer text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  clean text := nullif(trim(coalesce(p_answer, '')), '');
begin
  if not exists (select 1 from space_members m join spaces s on s.id = m.space_id
                  where m.space_id = p_space and m.user_id = uid and m.left_at is null and s.kind = 'couple') then
    raise exception 'not_member';
  end if;
  if p_day > today or p_day < today - 7 then raise exception 'invalid_day'; end if;
  if clean is null then
    delete from couple_day_answers where space_id = p_space and user_id = uid and day = p_day;
    return;
  end if;
  insert into couple_day_answers (space_id, user_id, day, answer)
  values (p_space, uid, p_day, clean)
  on conflict (space_id, user_id, day) do update set answer = excluded.answer, updated_at = now();
end $$;
revoke all on function set_couple_answer from public, anon;
grant execute on function set_couple_answer to authenticated;

-- A versão dos dados sobe para os dois, para o outro aparelho e a outra pessoa verem (RN-181).
create function bump_couple_answers() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform bump_versions(array(
    select user_id from space_members
     where space_id = coalesce(new.space_id, old.space_id) and left_at is null and user_id is not null));
  return null;
end $$;
revoke all on function bump_couple_answers() from public, anon, authenticated;
create trigger bump after insert or update or delete on couple_day_answers
  for each row execute function bump_couple_answers();

-- Quem sai do Casal leva as respostas embora.
create function drop_couple_answers() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from couple_day_answers where space_id = old.space_id and user_id = old.user_id;
  return null;
end $$;
revoke all on function drop_couple_answers() from public, anon, authenticated;
create trigger members_drop_answers after update on space_members
  for each row when (old.user_id is not null and old.left_at is null and new.left_at is not null)
  execute function drop_couple_answers();
