-- Aurevo: aviso (push) quando o cronômetro de um passo de receita acaba (RN-212).
--
-- O cronômetro corre no aparelho (RN-211), mas com o app fechado ou a tela apagada o navegador não
-- toca. Para quem ligou os avisos, o aparelho registra aqui a hora em que o cronômetro acaba, e o
-- banco manda o push nessa hora, pelo mesmo caminho dos outros avisos (fila notifications, só
-- chama o app quando há o que enviar).
--
-- Dois cuidados:
--  * Silêncio: um cronômetro foi pedido por quem está cozinhando agora, então o horário de silêncio
--    (RN-111) não o segura. Os outros avisos continuam como eram.
--  * Aparelho com o app aberto: ele toca sozinho na hora e cancela o registro; o banco só envia
--    3 segundos depois do fim, então quem está com o app aberto não recebe duas vezes.
--
-- Os cronômetros guardam só o título ("Bolo · Forno") e a hora; nada de conteúdo da receita.

-- ---------- Novo tipo de aviso ----------
alter table notification_settings drop constraint notification_settings_types_off_check;
alter table notification_settings add constraint notification_settings_types_off_check check (types_off <@
  array['bills','tasks','habits','missions','invites','settlements','assigned','activity','weekly','timers']);
alter table notifications drop constraint notifications_kind_check;
alter table notifications add constraint notifications_kind_check check (kind in
  ('bills','tasks','habits','missions','invites','settlements','assigned','activity','weekly','day','timers'));

-- O silêncio não vale para os cronômetros. O resto da função é o da migração 18.
create or replace function deliverable_notifications(p_now timestamptz) returns setof uuid
language sql stable security definer set search_path = public as $$
  select n.id
    from notifications n
   cross join lateral notification_prefs(n.user_id) p
   cross join lateral (select extract(hour from p_now at time zone 'America/Sao_Paulo')::int as h) t
   where n.sent_at is null and n.expires_at > p_now and n.attempts < 3
     and (n.claimed_at is null or n.claimed_at < p_now - interval '10 minutes')
     and p.enabled and not n.kind = any(p.types_off)
     and (n.kind = 'timers' or not (case when p.quiet_start = p.quiet_end then false
                   when p.quiet_start < p.quiet_end then t.h >= p.quiet_start and t.h < p.quiet_end
                   else t.h >= p.quiet_start or t.h < p.quiet_end end))
     and exists (select 1 from push_subscriptions s where s.user_id = n.user_id)
     -- Missão já decidida ou desmarcada não precisa mais de aviso.
     and (n.kind <> 'missions' or exists (
            select 1 from mission_checks c where c.mission_id = n.ref and c.status = 'pending'))
     and (n.kind <> 'settlements' or exists (
            select 1 from couple_settlements c where c.id = n.ref and c.undone_at is null))
     and (n.kind <> 'tasks' or n.ref is null or exists (
            select 1 from items i
             where i.id = n.ref and i.done_at is null and i.deleted_at is null
               and n.dedupe_key = task_time_key(i.id, i.due_at)
               and task_is_for(i, n.user_id)))
   order by n.created_at;
$$;

-- ---------- Cronômetros registrados ----------
create table recipe_timers (
  user_id uuid not null references profiles(id) on delete cascade,
  -- O id vem do aparelho (receita, passo e tempo): registrar de novo o mesmo reinicia.
  id text not null check (length(id) between 1 and 120),
  title text not null check (length(trim(title)) between 1 and 120),
  ends_at timestamptz not null,
  sent_at timestamptz,
  primary key (user_id, id)
);
create index recipe_timers_due_idx on recipe_timers (ends_at) where sent_at is null;
-- Ninguém lê nem escreve direto: só as funções.
revoke all on recipe_timers from anon, authenticated;
alter table recipe_timers enable row level security;

-- Quantos cronômetros esperando cada pessoa pode ter (o mesmo limite do aparelho).
create function register_recipe_timer(p_id text, p_title text, p_ends_at timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  -- Só cronômetros que ainda vão acabar, dentro das 24 horas que o aparelho aceita.
  if p_ends_at <= now() or p_ends_at > now() + interval '25 hours' then
    raise exception 'invalid_timer';
  end if;
  perform 1 from profiles where id = uid for update;
  insert into recipe_timers (user_id, id, title, ends_at)
  values (uid, p_id, trim(p_title), p_ends_at)
  on conflict (user_id, id) do update
    set title = excluded.title, ends_at = excluded.ends_at, sent_at = null;
  -- No máximo 8 esperando: saem os que acabam mais longe.
  delete from recipe_timers t where t.user_id = uid and t.sent_at is null and t.id in (
    select r.id from recipe_timers r where r.user_id = uid and r.sent_at is null
     order by r.ends_at offset 8);
end $$;

-- Parar, dispensar ou o aparelho ter tocado sozinho: não precisa mais avisar.
create function cancel_recipe_timer(p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  delete from recipe_timers where user_id = uid and id = p_id;
end $$;

-- Passa para a fila de avisos os cronômetros que acabaram há pelo menos 3 segundos (e há menos de
-- 15 minutos: depois disso o aviso já não ajuda). Devolve quantos entraram.
create function enqueue_due_timers(p_now timestamptz default now()) returns int
language plpgsql security definer set search_path = public as $$
declare t record; n int := 0;
begin
  for t in
    update recipe_timers set sent_at = p_now
     where sent_at is null and ends_at <= p_now - interval '3 seconds'
       and ends_at > p_now - interval '15 minutes'
    returning user_id, id, title, ends_at
  loop
    perform queue_notification(
      t.user_id, 'timers', 'timer:' || md5(t.id) || ':' || extract(epoch from t.ends_at)::bigint,
      'O cronômetro acabou', t.title, '/listas', p_now + interval '15 minutes');
    n := n + 1;
  end loop;
  -- Os que ficaram para trás (aparelho sem rede, banco parado) já não valem; e limpa o antigo.
  update recipe_timers set sent_at = p_now where sent_at is null and ends_at <= p_now - interval '15 minutes';
  delete from recipe_timers where ends_at < p_now - interval '1 day';
  return n;
end $$;

-- Acorda o app para entregar o que está na fila (a mesma chamada de dispatch_tick).
create function wake_dispatch() returns void
language plpgsql security definer set search_path = public as $$
declare target text; secret text;
begin
  select decrypted_secret into target from vault.decrypted_secrets where name = 'aurevo_dispatch_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'aurevo_dispatch_secret';
  if target is null or secret is null then return; end if;
  perform net.http_post(
    url := target,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-aurevo-dispatch', secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000);
end $$;

-- Chamada a cada 5 segundos pelo agendador: sem cronômetro vencido, não faz nada (uma consulta no índice).
create function timers_tick() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from recipe_timers where sent_at is null and ends_at <= now() - interval '3 seconds') then
    return;
  end if;
  perform enqueue_due_timers(now());
  if exists (select 1 from deliverable_notifications(now())) then perform wake_dispatch(); end if;
end $$;

-- ---------- Privilégios ----------
revoke all on function enqueue_due_timers, wake_dispatch, timers_tick from public, anon, authenticated;
revoke all on function register_recipe_timer, cancel_recipe_timer from public, anon;
grant execute on function register_recipe_timer, cancel_recipe_timer to authenticated;

-- ---------- Agendador (não existe no banco dos testes) ----------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('aurevo-cronometros', '5 seconds', 'select public.timers_tick()');
  end if;
end $$;
