-- Aurevo: a lista de planos do painel também traz a ordem, para editar sem perdê-la.
create or replace function admin_plans() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'active', p.active, 'limits', p.limits, 'sort', p.sort,
      'accounts', (select count(*) from profiles pr left join subscriptions s on s.user_id = pr.id
                    where coalesce(s.plan_id, 'free') = p.id)) order by p.sort, p.id)
      from plans p), '[]');
end $$;
