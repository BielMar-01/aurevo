-- Aurevo: versão dos dados de cada pessoa (RN-181). Cada mudança no que alimenta Hoje, Dinheiro, Treinos e Listas
-- soma 1 na versão de quem enxerga aquele dado (a própria pessoa e, no que é compartilhado, os membros do espaço).
-- A API compara a versão antes de refazer as consultas: se nada mudou, responde "não mudou" (304) e o aparelho
-- segue com o que já tem. A versão não guarda conteúdo nenhum.

create table user_versions (
  user_id uuid primary key references profiles(id) on delete cascade,
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);
revoke all on user_versions from anon, authenticated;
alter table user_versions enable row level security;

create function bump_versions(p_users uuid[]) returns void
language sql security definer set search_path = public as $$
  insert into user_versions (user_id, version)
  select u, 1 from (select distinct unnest(p_users) as u) x
   where u is not null and exists (select 1 from profiles where id = u)
  on conflict (user_id) do update set version = user_versions.version + 1, updated_at = now();
$$;
revoke all on function bump_versions(uuid[]) from public, anon, authenticated;

create function my_data_version() returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce((select version from user_versions where user_id = auth.uid()), 0);
$$;
revoke all on function my_data_version() from public, anon;
grant execute on function my_data_version() to authenticated;

-- Um gatilho por tabela e por tipo de mudança, em lote (uma vez por comando, não por linha).
do $do$
declare
  spec record;
  sel text;
  src text;
  body text;
  parts text[];
begin
  for spec in
    select * from (values
      ('items',              'owner_id', 'space_id',        true),
      ('transactions',       'owner_id', 'couple_space_id', false),
      ('lists',              'owner_id', 'space_id',        false),
      ('workout_plans',      'owner_id', 'space_id',        false),
      ('goals',              'owner_id', 'space_id',        false),
      ('accounts',           'owner_id', null,              false),
      ('budgets',            'owner_id', null,              false),
      ('categories',         'owner_id', null,              false),
      ('goal_contributions', 'owner_id', null,              false),
      ('goal_plans',         'user_id',  null,              false),
      ('receivables',        'owner_id', null,              false),
      ('money_settings',     'user_id',  null,              false),
      ('month_closings',     'owner_id', null,              false),
      ('custom_exercises',   'owner_id', null,              false),
      ('workout_logs',       'owner_id', null,              false),
      ('workout_programs',   'owner_id', null,              false),
      ('habit_notes',        'user_id',  null,              false),
      ('habit_checks',       'user_id',  'habit',           false),
      ('profiles',           'id',       null,              false),
      ('space_members',      'user_id',  'space_id',        false),
      ('couple_settlements', 'from_user','space_id',        false)
    ) as t(tbl, user_col, space_col, shared_only)
  loop
    foreach src in array array['new_rows', 'old_rows'] loop
      sel := format('select r.%I from %s r where r.%I is not null', spec.user_col, src, spec.user_col);
      if spec.space_col = 'habit' then
        -- O total de um hábito compartilhado aparece para os outros membros do espaço.
        sel := sel || format(' union select m.user_id from %s r join items i on i.id = r.item_id'
                             ' join space_members m on m.space_id = i.space_id and m.left_at is null'
                             ' where i.visibility = ''shared''', src);
      elsif spec.space_col is not null then
        sel := sel || format(' union select m.user_id from %s r join space_members m on m.space_id = r.%I and m.left_at is null%s',
                             src, spec.space_col, case when spec.shared_only then ' where r.visibility = ''shared''' else '' end);
      end if;
      parts := parts || sel;
    end loop;
    -- parts[1] = só novas, parts[2] = só antigas (para inserir, apagar e mudar).
    execute format($f$create or replace function %I() returns trigger language plpgsql security definer set search_path = public as $b$
      begin perform bump_versions(array(%s)); return null; end $b$$f$, 'bump_ins_' || spec.tbl, parts[1]);
    execute format($f$create or replace function %I() returns trigger language plpgsql security definer set search_path = public as $b$
      begin perform bump_versions(array(%s)); return null; end $b$$f$, 'bump_del_' || spec.tbl, parts[2]);
    execute format($f$create or replace function %I() returns trigger language plpgsql security definer set search_path = public as $b$
      begin perform bump_versions(array(%s union %s)); return null; end $b$$f$, 'bump_upd_' || spec.tbl, parts[1], parts[2]);
    execute format('revoke all on function %I() from public, anon, authenticated', 'bump_ins_' || spec.tbl);
    execute format('revoke all on function %I() from public, anon, authenticated', 'bump_del_' || spec.tbl);
    execute format('revoke all on function %I() from public, anon, authenticated', 'bump_upd_' || spec.tbl);
    execute format('create trigger %I after insert on %I referencing new table as new_rows for each statement execute function %I()',
                   'bump_ins', spec.tbl, 'bump_ins_' || spec.tbl);
    execute format('create trigger %I after delete on %I referencing old table as old_rows for each statement execute function %I()',
                   'bump_del', spec.tbl, 'bump_del_' || spec.tbl);
    execute format('create trigger %I after update on %I referencing old table as old_rows new table as new_rows for each statement execute function %I()',
                   'bump_upd', spec.tbl, 'bump_upd_' || spec.tbl);
    parts := '{}';
  end loop;
end $do$;
