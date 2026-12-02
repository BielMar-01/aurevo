-- Aurevo: administração, primeira entrega. Papel de administrador, planos e assinaturas (ainda sem
-- cobrança) e um painel só de leitura.
-- O administrador vê metadados das contas (e-mail, nome, datas, plano). Nenhuma função daqui e
-- nenhuma política dá acesso a tarefas, hábitos, dinheiro, treinos, grupos, fotos ou notas.

create table plans (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,30}$'),
  name text not null check (length(trim(name)) between 1 and 40),
  active boolean not null default true,
  -- Limites e recursos do plano, a definir quando houver mais de um.
  limits jsonb not null default '{}',
  sort int not null default 0,
  created_at timestamptz not null default now()
);
insert into plans (id, name, sort) values ('free', 'Grátis', 0);

-- Quem não tem linha aqui está no plano Grátis.
create table subscriptions (
  user_id uuid primary key references profiles(id) on delete cascade,
  plan_id text not null references plans(id),
  status text not null check (status in ('trial','active','past_due','canceled','paused','courtesy')),
  source text not null check (source in ('paid','courtesy','trial')),
  started_at timestamptz not null default now(),
  ends_at timestamptz,
  -- Identificador no provedor de pagamento, quando houver. Nunca dados de cartão.
  provider_ref text,
  updated_at timestamptz not null default now()
);

create table admins (
  user_id uuid primary key references profiles(id) on delete cascade,
  level text not null check (level in ('admin','owner')),
  created_at timestamptz not null default now()
);

create table admin_log (
  id bigint generated always as identity primary key,
  admin_id uuid references profiles(id) on delete set null,
  action text not null,
  detail jsonb not null default '{}',
  at timestamptz not null default now()
);
create index on admin_log (at desc);

-- Fechadas: nem a própria pessoa lê. Só as funções abaixo, e só para quem é administrador.
revoke all on plans, subscriptions, admins, admin_log from anon, authenticated;
alter table plans enable row level security;
alter table subscriptions enable row level security;
alter table admins enable row level security;
alter table admin_log enable row level security;

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

create function require_admin() returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  return auth.uid();
end $$;

-- Os números da visão geral. Só contagens.
create function admin_overview() returns jsonb
language plpgsql security definer set search_path = public as $$
declare result jsonb;
begin
  perform require_admin();
  select jsonb_build_object(
    'accounts', (select count(*) from profiles),
    'new_7d', (select count(*) from profiles where created_at >= now() - interval '7 days'),
    'new_30d', (select count(*) from profiles where created_at >= now() - interval '30 days'),
    'active_7d', (select count(*) from auth.users where last_sign_in_at >= now() - interval '7 days'),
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

-- Lista de contas: só metadados. O termo vale para e-mail e nome (sem curingas do usuário).
create function admin_accounts(p_search text default '', p_limit int default 25, p_offset int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_admin();
  term text := '%' || replace(replace(replace(trim(coalesce(p_search, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  lim int := least(greatest(coalesce(p_limit, 25), 1), 100);
  off int := greatest(coalesce(p_offset, 0), 0);
  result jsonb;
begin
  if off = 0 then
    insert into admin_log (admin_id, action, detail)
    values (uid, 'list_accounts', jsonb_build_object('search', left(trim(coalesce(p_search, '')), 80)));
  end if;
  select jsonb_build_object(
    'total', (select count(*) from profiles pr join auth.users u on u.id = pr.id
               where u.email ilike term or pr.display_name ilike term),
    'rows', coalesce((
      select jsonb_agg(r) from (
        select jsonb_build_object(
          'id', pr.id,
          'name', pr.display_name,
          'email', u.email,
          'created_at', pr.created_at,
          'last_sign_in_at', u.last_sign_in_at,
          'confirmed', u.email_confirmed_at is not null,
          'plan', coalesce(p.name, 'Grátis'),
          'status', coalesce(s.status, 'active'),
          'is_admin', exists (select 1 from admins a where a.user_id = pr.id)
        ) as r
        from profiles pr
        join auth.users u on u.id = pr.id
        left join subscriptions s on s.user_id = pr.id
        left join plans p on p.id = coalesce(s.plan_id, 'free')
        where u.email ilike term or pr.display_name ilike term
        order by pr.created_at desc, pr.id
        limit lim offset off) page), '[]')
  ) into result;
  return result;
end $$;

create function admin_plans() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'active', p.active, 'limits', p.limits,
      'accounts', (select count(*) from profiles pr left join subscriptions s on s.user_id = pr.id
                    where coalesce(s.plan_id, 'free') = p.id)) order by p.sort, p.id)
      from plans p), '[]');
end $$;

revoke all on function require_admin from public, anon, authenticated;
revoke all on function is_admin, admin_overview, admin_accounts, admin_plans from public, anon;
grant execute on function is_admin, admin_overview, admin_accounts, admin_plans to authenticated;
