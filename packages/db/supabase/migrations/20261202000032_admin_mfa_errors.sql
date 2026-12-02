-- Aurevo: o painel de administração exige verificação em duas etapas, e mostra as falhas do app.

-- Só vale a sessão que passou pelo segundo fator (aal2). Mesmo que a tela seja contornada, as
-- funções do painel recusam quem entrou só com a senha.
create or replace function require_admin() returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() or coalesce(auth.jwt()->>'aal', '') <> 'aal2' then
    raise exception 'not_admin';
  end if;
  return auth.uid();
end $$;

-- A visão geral ganha as falhas das últimas 24 horas.
create or replace function admin_overview() returns jsonb
language plpgsql security definer set search_path = public as $$
declare result jsonb;
begin
  perform require_admin();
  select jsonb_build_object(
    'accounts', (select count(*) from profiles),
    'new_7d', (select count(*) from profiles where created_at >= now() - interval '7 days'),
    'new_30d', (select count(*) from profiles where created_at >= now() - interval '30 days'),
    'active_7d', (select count(*) from auth.users where last_sign_in_at >= now() - interval '7 days'),
    'errors_24h', (select count(*) from app_errors where at >= now() - interval '24 hours'),
    'by_plan', coalesce((
      select jsonb_agg(jsonb_build_object('plan', p.id, 'name', p.name, 'accounts', coalesce(c.n, 0)) order by p.sort, p.id)
        from plans p
        left join (
          select coalesce(s.plan_id, 'free') as plan_id, count(*) as n
            from profiles pr left join subscriptions s on s.user_id = pr.id
           group by 1) c on c.plan_id = p.id), '[]'),
    'spaces', jsonb_build_object(
      'couple', (select count(*) from spaces where kind = 'couple'),
      'family', (select count(*) from spaces where kind = 'family'),
      'group',  (select count(*) from spaces where kind = 'group'))
  ) into result;
  return result;
end $$;

-- As falhas agrupadas: o que falhou, onde, quantas vezes e para quantas pessoas. Sem quem foi,
-- sem o detalhe técnico e sem nada do que a pessoa guarda.
create function admin_errors(p_days int default 7) returns jsonb
language plpgsql security definer set search_path = public as $$
declare days int := least(greatest(coalesce(p_days, 7), 1), 30);
begin
  perform require_admin();
  return coalesce((
    select jsonb_agg(row_to_json(g)::jsonb order by g.last_at desc) from (
      select source, screen, left(message, 200) as message,
             count(*) as occurrences, count(distinct user_id) as people, max(at) as last_at
        from app_errors
       where at >= now() - make_interval(days => days)
       group by source, screen, left(message, 200)
       order by max(at) desc
       limit 50) g), '[]');
end $$;

revoke all on function admin_errors from public, anon;
grant execute on function admin_errors to authenticated;
