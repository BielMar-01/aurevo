-- Aurevo: avisos com o app fechado (Web Push) e lembretes (RN-110 a RN-113).
-- O banco decide o que avisar e a quem. O app só entrega, e só com o segredo de envio.

-- ---------- Preferências ----------
create table notification_settings (
  user_id uuid primary key references profiles(id) on delete cascade,
  enabled boolean not null default true,
  types_off text[] not null default '{}'
    check (types_off <@ array['bills','tasks','habits','missions','invites','settlements']),
  -- Silêncio (RN-111). Início igual ao fim: sem silêncio.
  quiet_start smallint not null default 22 check (quiet_start between 0 and 23),
  quiet_end smallint not null default 8 check (quiet_end between 0 and 23),
  reminder_hour smallint not null default 9 check (reminder_hour between 0 and 23),
  habit_hour smallint not null default 19 check (habit_hour between 0 and 23),
  -- A notificação aparece na tela bloqueada: valores só se a pessoa pedir.
  show_values boolean not null default false
);
revoke all on notification_settings from anon, authenticated;
grant select, insert, update on notification_settings to authenticated;
alter table notification_settings enable row level security;
create policy notification_settings_own on notification_settings
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Aparelhos inscritos ----------
-- O servidor chama este endereço: só valem os serviços de push dos navegadores.
create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  endpoint text not null unique check (
    length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/[^[:space:]]+$'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}={0,2}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}={0,2}$'),
  created_at timestamptz not null default now()
);
create index on push_subscriptions (user_id);
revoke all on push_subscriptions from anon, authenticated;
grant select, delete on push_subscriptions to authenticated;
alter table push_subscriptions enable row level security;
create policy push_own_read on push_subscriptions for select using (user_id = auth.uid());
create policy push_own_delete on push_subscriptions for delete using (user_id = auth.uid());

-- Num aparelho que trocou de conta, vale quem entrou por último.
create function save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  perform 1 from profiles where id = uid for update;
  insert into push_subscriptions (user_id, endpoint, p256dh, auth)
  values (uid, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  -- No máximo 10 aparelhos: saem os mais antigos.
  delete from push_subscriptions where user_id = uid and id in (
    select id from push_subscriptions where user_id = uid and endpoint <> p_endpoint
     order by created_at desc offset 9);
end $$;

-- ---------- Fila ----------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('bills','tasks','habits','missions','invites','settlements')),
  -- O mesmo motivo não avisa duas vezes.
  dedupe_key text not null,
  title text not null,
  body text not null,
  url text not null,
  ref uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz,
  attempts int not null default 0,
  sent_at timestamptz,
  unique (user_id, dedupe_key)
);
create index on notifications (expires_at) where sent_at is null;
-- Ninguém lê nem escreve direto: só as funções.
revoke all on notifications from anon, authenticated;
alter table notifications enable row level security;

-- Preferências com os padrões de quem nunca abriu a tela.
create function notification_prefs(p_user uuid) returns notification_settings
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select s from notification_settings s where s.user_id = p_user),
    row(p_user, true, '{}'::text[], 22, 8, 9, 19, false)::notification_settings);
$$;

-- Só guarda aviso para quem tem aparelho inscrito e não desligou o tipo.
create function wants_notification(p_user uuid, p_kind text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_user is not null
     and exists (select 1 from push_subscriptions where user_id = p_user)
     and (select p.enabled and not p_kind = any(p.types_off) from notification_prefs(p_user) p);
$$;

create function queue_notification(
  p_user uuid, p_kind text, p_key text, p_title text, p_body text, p_url text,
  p_expires timestamptz, p_ref uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not wants_notification(p_user, p_kind) then return; end if;
  insert into notifications (user_id, kind, dedupe_key, title, body, url, expires_at, ref)
  values (p_user, p_kind, p_key, p_title, left(p_body, 300), p_url, p_expires, p_ref)
  on conflict (user_id, dedupe_key) do nothing;
end $$;

create function brl(p_cents bigint) returns text
language sql immutable set search_path = public as $$
  select 'R$ ' || translate(to_char(p_cents / 100.0, 'FM999,999,999,990.00'), ',.', '.,');
$$;

-- "A, B, C e mais 2".
create function list_names(p_names text[]) returns text
language sql immutable set search_path = public as $$
  select array_to_string(p_names[1:3], ', ')
         || case when cardinality(p_names) > 3 then ' e mais ' || (cardinality(p_names) - 3) else '' end;
$$;

create function in_space(p_space uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members
                  where space_id = p_space and user_id = p_user and left_at is null);
$$;

-- ---------- Lembretes com hora (um resumo por dia e por tipo) ----------
create function enqueue_reminders(p_now timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare
  local_now timestamp := p_now at time zone 'America/Sao_Paulo';
  today date := local_now::date;
  hour int := extract(hour from local_now);
  day_end timestamptz := ((today + 1)::timestamp) at time zone 'America/Sao_Paulo';
  person record; prefs notification_settings; names text[]; due_today text[]; due_next text[]; body text;
begin
  for person in select distinct user_id as id from push_subscriptions loop
    prefs := notification_prefs(person.id);
    continue when not prefs.enabled;

    if hour >= prefs.reminder_hour then
      -- Contas: na véspera e no dia. A da casa avisa só quem paga.
      select
        array_agg(b.label order by b.title) filter (where b.due = today),
        array_agg(b.label order by b.title) filter (where b.due = today + 1)
        into due_today, due_next
        from (
          select i.title, (i.due_at at time zone 'America/Sao_Paulo')::date as due,
                 i.title || case when prefs.show_values
                   then ' (' || brl((i.data->>'amount_cents')::bigint) || ')' else '' end as label
            from items i
           where i.kind = 'bill' and i.done_at is null and i.deleted_at is null
             and not i.data ? 'income' and not i.data ? 'paused'
             and in_space(i.space_id, person.id)
             and (case when i.visibility = 'private' then i.owner_id = person.id
                       else i.data->>'payer' = person.id::text end)
        ) b
       where b.due in (today, today + 1);
      if due_today is not null or due_next is not null then
        body := concat_ws(' ',
          'Vence hoje: ' || list_names(due_today) || '.',
          'Vence amanhã: ' || list_names(due_next) || '.');
        perform queue_notification(person.id, 'bills', 'bills:' || today, 'Contas a pagar', body,
                                   '/dinheiro', day_end);
      end if;

      -- Tarefas do dia, inclusive os cuidados que se repetem. Com responsável, avisa só ele.
      select array_agg(i.title order by i.created_at) into names
        from items i
       where i.kind = 'task' and i.done_at is null and i.deleted_at is null
         and (i.due_at at time zone 'America/Sao_Paulo')::date = today
         and in_space(i.space_id, person.id)
         and (case when i.visibility = 'private' then i.owner_id = person.id
                   else coalesce(i.data->>'assignee', person.id::text) = person.id::text end);
      if names is not null then
        perform queue_notification(person.id, 'tasks', 'tasks:' || today, 'Tarefas de hoje',
          case when cardinality(names) = 1 then '1 tarefa para hoje: '
               else cardinality(names) || ' tarefas para hoje: ' end || list_names(names) || '.',
          '/hoje', day_end);
      end if;
    end if;

    if hour >= prefs.habit_hour then
      select array_agg(i.title order by i.created_at) into names
        from items i
       where i.kind = 'habit' and i.deleted_at is null and in_space(i.space_id, person.id)
         and (i.visibility = 'shared' or i.owner_id = person.id)
         and (not i.data ? 'weekdays' or jsonb_typeof(i.data->'weekdays') <> 'array'
              or i.data->'weekdays' @> to_jsonb(extract(dow from today)::int))
         and not exists (select 1 from habit_checks h
                          where h.item_id = i.id and h.user_id = person.id and h.day = today)
         -- Com "vezes por semana", para de lembrar quando a meta é cumprida.
         and (i.data->>'times_per_week' is null or (
               select count(*) from habit_checks h
                where h.item_id = i.id and h.user_id = person.id
                  and h.day >= date_trunc('week', today)::date and h.day <= today
             ) < (i.data->>'times_per_week')::int);
      if names is not null then
        perform queue_notification(person.id, 'habits', 'habits:' || today, 'Hábitos de hoje',
          'Ainda falta marcar: ' || list_names(names) || '.', '/hoje', day_end);
      end if;
    end if;
  end loop;
end $$;

-- ---------- Avisos de acontecimentos ----------
create function notify_mission() returns trigger
language plpgsql security definer set search_path = public as $$
declare mission items%rowtype; child text; guardian record;
begin
  if new.status = 'returned' then
    -- Pedido para refazer: quando a criança marcar de novo, avisa de novo.
    delete from notifications where ref = new.mission_id
       and dedupe_key = 'mission:' || new.mission_id || ':' || new.period;
    return null;
  end if;
  if new.status <> 'pending' or (tg_op = 'UPDATE' and old.status = 'pending') then return null; end if;
  select * into mission from items where id = new.mission_id;
  select display_name into child from space_members where id = (mission.data->>'member_id')::uuid;
  for guardian in
    select user_id from space_members
     where space_id = mission.space_id and left_at is null and user_id is not null
       and role in ('owner','guardian')
       -- Quem está com a criança no próprio aparelho não precisa do aviso nele.
       and user_id is distinct from auth.uid()
  loop
    perform queue_notification(guardian.user_id, 'missions',
      'mission:' || new.mission_id || ':' || new.period, 'Modo Kids',
      coalesce(child, 'A criança') || ' marcou “' || mission.title || '”. Aguardando a sua aprovação.',
      '/espacos/familia/kids', now() + interval '24 hours', new.mission_id);
  end loop;
  return null;
end $$;
create trigger mission_checks_notify after insert or update of status on mission_checks
  for each row execute function notify_mission();

create function notify_invite_accepted() returns trigger
language plpgsql security definer set search_path = public as $$
declare guest text; kind space_kind;
begin
  select display_name into guest from profiles where id = new.used_by;
  select s.kind into kind from spaces s where s.id = new.space_id;
  perform queue_notification(new.created_by, 'invites', 'invite:' || new.id, 'Convite aceito',
    coalesce(guest, 'Alguém') || ' entrou '
      || case kind when 'family' then 'na sua Família.' else 'no seu Casal.' end,
    '/espacos', now() + interval '24 hours');
  return null;
end $$;
create trigger invites_notify after update of used_at on invites
  for each row when (old.used_at is null and new.used_at is not null)
  execute function notify_invite_accepted();

create function notify_settlement() returns trigger
language plpgsql security definer set search_path = public as $$
declare other uuid; author text;
begin
  other := case when new.from_user = auth.uid() then new.to_user else new.from_user end;
  if auth.uid() is null or other = auth.uid() then return null; end if;
  select display_name into author from profiles where id = auth.uid();
  perform queue_notification(other, 'settlements', 'settlement:' || new.id, 'Acerto do casal',
    coalesce(author, 'A outra pessoa') || ' marcou o acerto de ' || to_char(new.month, 'MM/YYYY')
      || ' como feito.'
      || case when (notification_prefs(other)).show_values
              then ' Valor: ' || brl(new.amount_cents) || '.' else '' end,
    '/espacos', now() + interval '24 hours', new.id);
  return null;
end $$;
create trigger couple_settlements_notify after insert on couple_settlements
  for each row execute function notify_settlement();

-- ---------- Entrega ----------
-- O que dá para enviar agora: na hora certa, fora do silêncio e ainda fazendo sentido.
create function deliverable_notifications(p_now timestamptz) returns setof uuid
language sql stable security definer set search_path = public as $$
  select n.id
    from notifications n
   cross join lateral notification_prefs(n.user_id) p
   cross join lateral (select extract(hour from p_now at time zone 'America/Sao_Paulo')::int as h) t
   where n.sent_at is null and n.expires_at > p_now and n.attempts < 3
     and (n.claimed_at is null or n.claimed_at < p_now - interval '10 minutes')
     and p.enabled and not n.kind = any(p.types_off)
     and not (case when p.quiet_start = p.quiet_end then false
                   when p.quiet_start < p.quiet_end then t.h >= p.quiet_start and t.h < p.quiet_end
                   else t.h >= p.quiet_start or t.h < p.quiet_end end)
     and exists (select 1 from push_subscriptions s where s.user_id = n.user_id)
     -- Missão já decidida ou desmarcada não precisa mais de aviso.
     and (n.kind <> 'missions' or exists (
            select 1 from mission_checks c where c.mission_id = n.ref and c.status = 'pending'))
     and (n.kind <> 'settlements' or exists (
            select 1 from couple_settlements c where c.id = n.ref and c.undone_at is null))
   order by n.created_at;
$$;

-- Só o resumo do segredo fica aqui. O segredo está no cofre do Supabase e no app.
create table app_secrets (
  name text primary key,
  hash text not null
);
revoke all on app_secrets from anon, authenticated;
alter table app_secrets enable row level security;

create function require_dispatch_secret(p_secret text) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from app_secrets
                  where name = 'dispatch' and hash = secret_hash(coalesce(p_secret, ''))) then
    raise exception 'invalid_secret';
  end if;
end $$;

-- Aberta a quem não tem conta porque quem chama é o servidor, sem sessão: o segredo é a chave.
create function claim_notifications(p_secret text, p_limit int default 100) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ids uuid[]; result jsonb;
begin
  perform require_dispatch_secret(p_secret);
  -- Duas entregas ao mesmo tempo não pegam os mesmos avisos.
  perform pg_advisory_xact_lock(hashtext('aurevo.dispatch'));
  perform enqueue_reminders(now());
  select array_agg(id) into ids from (
    select d as id from deliverable_notifications(now()) d
     limit least(greatest(p_limit, 1), 200)) chosen;
  update notifications set claimed_at = now(), attempts = attempts + 1 where id = any(ids);
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', n.id, 'title', n.title, 'body', n.body, 'url', n.url, 'kind', n.kind,
      'subscriptions', (select jsonb_agg(jsonb_build_object(
          'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
         from push_subscriptions s where s.user_id = n.user_id))), '[]')
    into result from notifications n where n.id = any(ids);
  return result;
end $$;

-- p_gone: endereços que o serviço de push disse que não existem mais.
create function finish_notifications(p_secret text, p_sent uuid[], p_gone text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_dispatch_secret(p_secret);
  update notifications set sent_at = now() where id = any(p_sent) and claimed_at is not null;
  delete from push_subscriptions where endpoint = any(p_gone);
end $$;

-- Chamada pelo agendador. Só acorda o app quando há o que enviar.
create function dispatch_tick() returns void
language plpgsql security definer set search_path = public as $$
declare target text; secret text;
begin
  perform enqueue_reminders(now());
  delete from notifications where created_at < now() - interval '14 days';
  if not exists (select 1 from deliverable_notifications(now())) then return; end if;
  select decrypted_secret into target from vault.decrypted_secrets where name = 'aurevo_dispatch_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'aurevo_dispatch_secret';
  if target is null or secret is null then return; end if;
  perform net.http_post(
    url := target,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-aurevo-dispatch', secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000);
end $$;

-- ---------- Privilégios ----------
revoke all on function notification_prefs, wants_notification, queue_notification, brl,
  list_names, in_space, enqueue_reminders, notify_mission, notify_invite_accepted,
  notify_settlement, deliverable_notifications, require_dispatch_secret, dispatch_tick
  from public, anon, authenticated;
revoke all on function save_push_subscription from public, anon;
grant execute on function save_push_subscription to authenticated;
revoke all on function claim_notifications, finish_notifications from public, authenticated;
grant execute on function claim_notifications, finish_notifications to anon;

-- ---------- Agendador (não existe no banco dos testes) ----------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('aurevo-avisos', '*/15 * * * *', 'select public.dispatch_tick()');
  end if;
end $$;
