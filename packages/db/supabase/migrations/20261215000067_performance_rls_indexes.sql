-- Aurevo: desempenho da RLS e dos índices (RN-200, sem mudar nenhuma regra de acesso).
--
-- 1) `auth.uid()` cru dentro de uma policy é avaliado linha a linha. Embrulhado em `(select ...)`,
--    o Postgres calcula uma vez por consulta (initplan). 2) `is_member(space_id)` recebe um valor
--    diferente por linha, então não pode ser calculado uma vez; trocado por `space_id in (select
--    member_space_ids())`, vira uma lista calculada uma vez e consultada por hash. Os dois
--    resultados são idênticos aos de antes: só muda a forma de calcular.
-- As migrações antigas não são tocadas: as policies são reescritas aqui, a partir do que existe.

-- Os espaços em que a pessoa é membro ativo: o mesmo critério de is_member().
create function member_space_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select space_id from space_members where user_id = (select auth.uid()) and left_at is null;
$$;
revoke all on function member_space_ids() from public, anon;
grant execute on function member_space_ids() to authenticated;

-- Quem procura "meus espaços" filtra por user_id: a chave única existente começa por space_id.
create index space_members_user_active_idx on space_members (user_id, space_id) where left_at is null;

-- As consultas do Hoje filtram por tipo e espaço e ignoram o que foi excluído.
create index items_space_kind_created_idx on items (space_id, kind, created_at) where deleted_at is null;
-- "O que já foi comprado" (sugestões de compra): últimas marcações de itens de lista.
create index items_bought_idx on items (space_id, done_at desc) where kind = 'list_item' and done_at is not null;

do $$
declare
  p record;
  using_sql text;
  check_sql text;
begin
  for p in select schemaname, tablename, policyname, qual, with_check
             from pg_policies
            where schemaname = 'public'
              and (coalesce(qual, '') ~ 'auth\.uid\(\)|is_member\(' or coalesce(with_check, '') ~ 'auth\.uid\(\)|is_member\(')
  loop
    -- O que já está embrulhado aparece como "( SELECT auth.uid() AS uid)" e não se repete.
    using_sql := regexp_replace(
      regexp_replace(p.qual, '(?<!SELECT )auth\.uid\(\)', '(select auth.uid())', 'g'),
      'is_member\(([a-z_][a-z_0-9.]*)\)', '(\1 in (select member_space_ids()))', 'g');
    check_sql := regexp_replace(
      regexp_replace(p.with_check, '(?<!SELECT )auth\.uid\(\)', '(select auth.uid())', 'g'),
      'is_member\(([a-z_][a-z_0-9.]*)\)', '(\1 in (select member_space_ids()))', 'g');
    if using_sql is distinct from p.qual then
      execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, using_sql);
    end if;
    if check_sql is distinct from p.with_check then
      execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, check_sql);
    end if;
  end loop;
end $$;
