-- Aurevo: relatórios do administrador e contadores anônimos de uso por função.
-- O contador guarda só o dia, o nome da função e quantas vezes abriu. Nada de pessoa nem de conteúdo.

create table feature_hits (
  day date not null,
  feature text not null check (feature in (
    'hoje','tarefas','agenda','listas','habitos','resumo','dinheiro','treinos','saude','metas',
    'casa','espacos','busca','configuracoes','perfil','avisos')),
  hits bigint not null default 0,
  primary key (day, feature)
);
revoke all on feature_hits from anon, authenticated;
alter table feature_hits enable row level security;

create function track_feature(p_feature text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into feature_hits (day, feature, hits)
  values ((now() at time zone 'America/Sao_Paulo')::date, p_feature, 1)
  on conflict (day, feature) do update set hits = feature_hits.hits + 1;
exception when check_violation then
  return;
end $$;
revoke all on function track_feature(text) from public, anon;
grant execute on function track_feature(text) to authenticated;

-- Relatório do período (7 a 90 dias). Só contagens; cada consulta fica registrada.
create function admin_report(p_days int default 30) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_admin();
  n int := least(greatest(coalesce(p_days, 30), 7), 90);
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  since date := today - (n - 1);
  result jsonb;
begin
  insert into admin_log (admin_id, action, detail) values (uid, 'report', jsonb_build_object('days', n));
  select jsonb_build_object(
    'days', n,
    'signups', coalesce((
      select jsonb_agg(jsonb_build_object('day', d::date, 'n', coalesce(c.n, 0)) order by d)
        from generate_series(since, today, interval '1 day') d
        left join (select (created_at at time zone 'America/Sao_Paulo')::date as day, count(*) n
                     from profiles group by 1) c on c.day = d::date), '[]'),
    'active', coalesce((
      select jsonb_agg(jsonb_build_object('day', d::date, 'n', coalesce(c.n, 0)) order by d)
        from generate_series(since, today, interval '1 day') d
        left join (select day, count(*) n from activity_days group by 1) c on c.day = d::date), '[]'),
    'dau', (select count(*) from activity_days where day = today),
    'wau', (select count(distinct user_id) from activity_days where day > today - 7),
    'mau', (select count(distinct user_id) from activity_days where day > today - 30),
    'accounts', (select count(*) from profiles),
    'new_in_period', (select count(*) from profiles where (created_at at time zone 'America/Sao_Paulo')::date >= since),
    'funnel', jsonb_build_object(
      'signed_up', (select count(*) from profiles),
      'created_something', (select count(distinct owner_id) from items where deleted_at is null),
      'active_3_days', (select count(*) from (select user_id from activity_days group by 1 having count(*) >= 3) x)),
    -- Quem entrou há 8 a 37 dias e voltou a fazer algo 7 dias ou mais depois de se cadastrar.
    'retention', jsonb_build_object(
      'cohort', (select count(*) from profiles where created_at between now() - interval '37 days' and now() - interval '8 days'),
      'returned', (select count(*) from profiles p
                    where p.created_at between now() - interval '37 days' and now() - interval '8 days'
                      and exists (select 1 from activity_days a where a.user_id = p.id
                                    and a.day >= (p.created_at at time zone 'America/Sao_Paulo')::date + 7))),
    -- Quantas pessoas usam cada função (alguma vez) e quantas marcações ou itens foram criados no período.
    'features', jsonb_build_array(
      jsonb_build_object('key','tasks','people',(select count(distinct owner_id) from items where kind='task' and deleted_at is null),'created',(select count(*) from items where kind='task' and (created_at at time zone 'America/Sao_Paulo')::date >= since)),
      jsonb_build_object('key','habits','people',(select count(distinct owner_id) from items where kind='habit' and deleted_at is null),'created',(select count(*) from habit_checks where day >= since)),
      jsonb_build_object('key','lists','people',(select count(distinct owner_id) from items where kind='list_item' and deleted_at is null),'created',(select count(*) from items where kind='list_item' and (created_at at time zone 'America/Sao_Paulo')::date >= since)),
      jsonb_build_object('key','money','people',(select count(distinct owner_id) from transactions where deleted_at is null),'created',(select count(*) from transactions where created_at::date >= since)),
      jsonb_build_object('key','workouts','people',(select count(distinct owner_id) from workout_logs),'created',(select count(*) from workout_logs where (created_at at time zone 'America/Sao_Paulo')::date >= since)),
      jsonb_build_object('key','health','people',(select count(distinct owner_id) from health_logs),'created',(select count(*) from health_logs where day >= since)),
      jsonb_build_object('key','life_goals','people',(select count(distinct owner_id) from life_goals),'created',(select count(*) from life_goals where (created_at at time zone 'America/Sao_Paulo')::date >= since)),
      jsonb_build_object('key','work_area','people',(select count(distinct owner_id) from items where data->>'area' = 'work' and deleted_at is null),'created',(select count(*) from items where data->>'area' = 'work' and (created_at at time zone 'America/Sao_Paulo')::date >= since)),
      jsonb_build_object('key','couple','people',(select count(distinct user_id) from space_members m join spaces s on s.id = m.space_id where s.kind='couple' and m.left_at is null),'created',(select count(*) from spaces where kind='couple' and (created_at at time zone 'America/Sao_Paulo')::date >= since)),
      jsonb_build_object('key','family','people',(select count(distinct user_id) from space_members m join spaces s on s.id = m.space_id where s.kind='family' and m.left_at is null),'created',(select count(*) from spaces where kind='family' and (created_at at time zone 'America/Sao_Paulo')::date >= since)),
      jsonb_build_object('key','group','people',(select count(distinct user_id) from space_members m join spaces s on s.id = m.space_id where s.kind='group' and m.left_at is null),'created',(select count(*) from spaces where kind='group' and (created_at at time zone 'America/Sao_Paulo')::date >= since)),
      jsonb_build_object('key','share_links','people',(select count(distinct owner_id) from list_links),'created',(select count(*) from list_links where (created_at at time zone 'America/Sao_Paulo')::date >= since))
    ),
    -- Quantas vezes cada tela abriu no período.
    'screens', coalesce((select jsonb_agg(jsonb_build_object('feature', feature, 'hits', hits) order by hits desc)
                           from (select feature, sum(hits) hits from feature_hits where day >= since group by 1) h), '[]')
  ) into result;
  return result;
end $$;
revoke all on function admin_report(int) from public, anon;
grant execute on function admin_report(int) to authenticated;
