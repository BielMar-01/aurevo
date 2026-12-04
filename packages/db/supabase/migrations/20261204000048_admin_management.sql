-- Aurevo: perfil administrador de gestão (RN-176). Contas, assinaturas por estado, ações com motivo,
-- registro de ações, administradores e planos. O administrador vê só metadados, nunca o conteúdo da pessoa.

create function is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid() and level = 'owner');
$$;

create function require_owner() returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'not_owner'; end if;
  return auth.uid();
end $$;

-- Visão geral com os estados das assinaturas e o que pede atenção.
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
    'is_owner', is_owner(),
    'by_plan', coalesce((
      select jsonb_agg(jsonb_build_object('plan', p.id, 'name', p.name, 'accounts', coalesce(c.n, 0)) order by p.sort, p.id)
        from plans p
        left join (
          select coalesce(s.plan_id, 'free') as plan_id, count(*) as n
            from profiles pr left join subscriptions s on s.user_id = pr.id
           group by 1) c on c.plan_id = p.id), '[]'),
    'by_status', jsonb_build_object(
      'free', (select count(*) from profiles pr where not exists (select 1 from subscriptions s where s.user_id = pr.id)),
      'trial', (select count(*) from subscriptions where status = 'trial'),
      'active', (select count(*) from subscriptions where status = 'active'),
      'past_due', (select count(*) from subscriptions where status = 'past_due'),
      'paused', (select count(*) from subscriptions where status = 'paused'),
      'canceled', (select count(*) from subscriptions where status = 'canceled'),
      'courtesy', (select count(*) from subscriptions where status = 'courtesy')),
    'attention', jsonb_build_object(
      'past_due', (select count(*) from subscriptions where status = 'past_due'),
      'ending_7d', (select count(*) from subscriptions
                     where status in ('trial', 'courtesy') and ends_at is not null and ends_at < now() + interval '7 days' and ends_at > now()),
      'unconfirmed_2d', (select count(*) from profiles pr join auth.users u on u.id = pr.id
                          where u.email_confirmed_at is null and pr.created_at < now() - interval '2 days')),
    'spaces', jsonb_build_object(
      'couple', (select count(*) from spaces where kind = 'couple'),
      'family', (select count(*) from spaces where kind = 'family'),
      'group',  (select count(*) from spaces where kind = 'group'))
  ) into result;
  return result;
end $$;

-- Ficha da conta: só metadados. Consultar uma ficha fica no registro.
create function admin_account(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_admin(); result jsonb;
begin
  if not exists (select 1 from profiles where id = p_id) then return null; end if;
  insert into admin_log (admin_id, action, detail) values (uid, 'view_account', jsonb_build_object('user', p_id));
  select jsonb_build_object(
    'id', pr.id,
    'name', pr.display_name,
    'email', u.email,
    'created_at', pr.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'confirmed', u.email_confirmed_at is not null,
    'admin_level', (select a.level from admins a where a.user_id = pr.id),
    'plan', coalesce(p.id, 'free'),
    'plan_name', coalesce(p.name, 'Grátis'),
    'subscription', (select jsonb_build_object('status', s.status, 'source', s.source, 'started_at', s.started_at,
                                               'ends_at', s.ends_at, 'updated_at', s.updated_at, 'provider_ref', s.provider_ref)
                       from subscriptions s where s.user_id = pr.id),
    'active_days_30', (select count(*) from activity_days a where a.user_id = pr.id and a.day > (now() at time zone 'America/Sao_Paulo')::date - 30),
    'spaces', (select coalesce(jsonb_agg(distinct s.kind), '[]') from space_members m join spaces s on s.id = m.space_id
                where m.user_id = pr.id and m.left_at is null and s.kind <> 'personal'),
    'history', coalesce((
      select jsonb_agg(h) from (
        select jsonb_build_object('at', l.at, 'action', l.action, 'detail', l.detail - 'user',
                                  'admin', (select ap.display_name from profiles ap where ap.id = l.admin_id)) as h
          from admin_log l
         where l.detail->>'user' = pr.id::text and l.action in ('set_subscription')
         order by l.at desc limit 20) x), '[]')
  ) into result
  from profiles pr
  join auth.users u on u.id = pr.id
  left join subscriptions s on s.user_id = pr.id
  left join plans p on p.id = s.plan_id
  where pr.id = p_id;
  return result;
end $$;

-- Assinaturas por estado, com as pendentes primeiro.
create function admin_subscriptions(p_status text default null, p_limit int default 25, p_offset int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_admin();
  lim int := least(greatest(coalesce(p_limit, 25), 1), 100);
  off int := greatest(coalesce(p_offset, 0), 0);
begin
  if p_status is not null and p_status not in ('trial','active','past_due','canceled','paused','courtesy') then
    raise exception 'invalid_status';
  end if;
  return jsonb_build_object(
    'total', (select count(*) from subscriptions s where p_status is null or s.status = p_status),
    'rows', coalesce((
      select jsonb_agg(r) from (
        select jsonb_build_object(
          'user_id', s.user_id, 'name', pr.display_name, 'email', u.email, 'plan', p.name,
          'status', s.status, 'source', s.source, 'started_at', s.started_at, 'ends_at', s.ends_at, 'updated_at', s.updated_at) as r
          from subscriptions s
          join profiles pr on pr.id = s.user_id
          join auth.users u on u.id = s.user_id
          join plans p on p.id = s.plan_id
         where p_status is null or s.status = p_status
         order by (s.status = 'past_due') desc, s.updated_at desc, s.user_id
         limit lim offset off) page), '[]'));
end $$;

-- Muda a assinatura de uma conta. O motivo é obrigatório e vai para o registro.
create function admin_set_subscription(p_user uuid, p_plan text, p_status text, p_reason text, p_ends_at timestamptz default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_admin();
  why text := trim(coalesce(p_reason, ''));
  src text;
begin
  if p_status not in ('trial','active','paused','canceled','courtesy') then raise exception 'invalid_status'; end if;
  if length(why) not between 3 and 200 then raise exception 'reason_required'; end if;
  if not exists (select 1 from profiles where id = p_user) then raise exception 'not_found'; end if;
  if not exists (select 1 from plans where id = p_plan and (active or p_plan = 'free')) then raise exception 'invalid_plan'; end if;
  if p_ends_at is not null and p_ends_at <= now() then raise exception 'invalid_end'; end if;
  src := case p_status when 'trial' then 'trial' when 'courtesy' then 'courtesy'
         else coalesce((select source from subscriptions where user_id = p_user), 'paid') end;
  insert into subscriptions (user_id, plan_id, status, source, ends_at, updated_at)
  values (p_user, p_plan, p_status, src, p_ends_at, now())
  on conflict (user_id) do update
     set plan_id = excluded.plan_id, status = excluded.status, source = excluded.source,
         ends_at = excluded.ends_at, updated_at = now();
  insert into admin_log (admin_id, action, detail)
  values (uid, 'set_subscription', jsonb_build_object('user', p_user, 'plan', p_plan, 'status', p_status,
                                                      'reason', why, 'ends_at', p_ends_at));
end $$;

-- Registro de ações do painel, só leitura.
create function admin_log_list(p_action text default null, p_limit int default 50, p_offset int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  lim int := least(greatest(coalesce(p_limit, 50), 1), 100);
  off int := greatest(coalesce(p_offset, 0), 0);
begin
  perform require_admin();
  return jsonb_build_object(
    'total', (select count(*) from admin_log where p_action is null or action = p_action),
    'rows', coalesce((
      select jsonb_agg(r) from (
        select jsonb_build_object('at', l.at, 'action', l.action, 'detail', l.detail,
                                  'admin', (select pr.display_name from profiles pr where pr.id = l.admin_id)) as r
          from admin_log l where p_action is null or l.action = p_action
         order by l.at desc, l.id desc limit lim offset off) page), '[]'));
end $$;

-- Administradores: só o administrador geral concede e retira.
create function admin_admins() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform require_owner();
  return coalesce((
    select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'name', pr.display_name, 'email', u.email,
                                        'level', a.level, 'since', a.created_at) order by a.created_at)
      from admins a join profiles pr on pr.id = a.user_id join auth.users u on u.id = a.user_id), '[]');
end $$;

create function admin_grant(p_email text, p_level text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_owner(); target uuid;
begin
  if p_level not in ('admin', 'owner') then raise exception 'invalid_level'; end if;
  select u.id into target from auth.users u where lower(u.email) = lower(trim(p_email));
  if target is null or not exists (select 1 from profiles where id = target) then raise exception 'not_found'; end if;
  insert into admins (user_id, level) values (target, p_level)
  on conflict (user_id) do update set level = excluded.level;
  insert into admin_log (admin_id, action, detail)
  values (uid, 'grant_admin', jsonb_build_object('user', target, 'level', p_level));
end $$;

create function admin_revoke(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_owner();
begin
  if p_user = uid then raise exception 'cannot_revoke_self'; end if;
  delete from admins where user_id = p_user;
  insert into admin_log (admin_id, action, detail) values (uid, 'revoke_admin', jsonb_build_object('user', p_user));
end $$;

-- Planos: só o administrador geral cria e edita. O plano Grátis não sai de venda.
create function admin_save_plan(p_id text, p_name text, p_active boolean, p_sort int default 0) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_owner();
begin
  if p_id = 'free' and not p_active then raise exception 'free_stays'; end if;
  insert into plans (id, name, active, sort) values (p_id, trim(p_name), p_active, coalesce(p_sort, 0))
  on conflict (id) do update set name = excluded.name, active = excluded.active, sort = excluded.sort;
  insert into admin_log (admin_id, action, detail)
  values (uid, 'save_plan', jsonb_build_object('plan', p_id, 'name', trim(p_name), 'active', p_active));
end $$;

revoke all on function require_owner() from public, anon, authenticated;
revoke all on function is_owner, admin_account, admin_subscriptions, admin_set_subscription, admin_log_list,
  admin_admins, admin_grant, admin_revoke, admin_save_plan from public, anon;
grant execute on function is_owner, admin_account, admin_subscriptions, admin_set_subscription, admin_log_list,
  admin_admins, admin_grant, admin_revoke, admin_save_plan to authenticated;
