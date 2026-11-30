-- Aurevo: perfil (foto e nome), dias ativos e registro de falhas do app.

-- ---------- Perfil ----------
-- A foto fica no armazenamento privado, sempre na pasta da própria pessoa.
alter table profiles add column avatar_path text,
  add column is_admin boolean not null default false,   -- só muda direto no banco
  add constraint avatar_in_own_folder
    check (avatar_path is null or avatar_path ~ ('^' || id::text || '/avatar-[0-9]{1,20}\.jpg$'));
grant update (avatar_path) on profiles to authenticated;

-- O nome também aparece nos espaços: os dois mudam juntos.
create function update_my_name(p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); wanted text := trim(coalesce(p_name, ''));
begin
  if length(wanted) not between 1 and 80 then raise exception 'invalid_name'; end if;
  update profiles set display_name = wanted where id = uid;
  update space_members set display_name = wanted where user_id = uid and left_at is null;
end $$;

-- ---------- Dias ativos ----------
-- Um dia em que a pessoa fez algo. Entrar na conta ou só abrir o app não conta.
create table activity_days (
  user_id uuid not null references profiles(id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);
revoke all on activity_days from anon, authenticated;
grant select on activity_days to authenticated;
alter table activity_days enable row level security;
create policy activity_days_own on activity_days for select using (user_id = auth.uid());

create function mark_active(p_user uuid, p_day date) returns void
language sql security definer set search_path = public as $$
  insert into activity_days (user_id, day)
  select p.id, p_day from profiles p
   where p.id = p_user and p_day <= (now() at time zone 'America/Sao_Paulo')::date
  on conflict do nothing;
$$;

-- Vale o dia em que a coisa aconteceu, mesmo que o envio venha depois (uso sem rede).
create function track_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); happened timestamptz;
begin
  if uid is null then return null; end if;
  if tg_table_name = 'habit_checks' then
    perform mark_active(uid, new.day);
    return null;
  end if;
  if tg_table_name = 'items' and tg_op = 'UPDATE' then
    if new.done_at is null or old.done_at is not null then return null; end if;
    happened := new.done_at;
  elsif tg_table_name = 'transactions' then
    happened := now();
  else
    happened := new.created_at;
  end if;
  perform mark_active(uid, (happened at time zone 'America/Sao_Paulo')::date);
  return null;
end $$;
create trigger items_activity_created after insert on items
  for each row execute function track_activity();
create trigger items_activity_done after update of done_at on items
  for each row execute function track_activity();
create trigger habit_checks_activity after insert on habit_checks
  for each row execute function track_activity();
create trigger lists_activity after insert on lists
  for each row execute function track_activity();
create trigger transactions_activity after insert on transactions
  for each row execute function track_activity();

-- O que já existia também conta.
insert into activity_days (user_id, day)
select user_id, day from (
  select owner_id as user_id, (created_at at time zone 'America/Sao_Paulo')::date as day from items
  union select user_id, day from habit_checks
  union select owner_id, (created_at at time zone 'America/Sao_Paulo')::date from transactions
) past
 where day <= (now() at time zone 'America/Sao_Paulo')::date
   and exists (select 1 from profiles p where p.id = past.user_id)
on conflict do nothing;

-- ---------- Registro de falhas ----------
-- O erro, a tela e a hora. Sem conteúdo de anotações e sem entradas ou saídas da conta.
create table app_errors (
  id bigint generated always as identity primary key,
  user_id uuid references profiles(id) on delete cascade,
  at timestamptz not null default now(),
  source text not null check (source in ('screen','crash','sync')),
  screen text not null check (length(screen) between 1 and 120),
  message text not null check (length(message) between 1 and 300),
  detail text check (length(detail) <= 1500),
  release text check (length(release) <= 40),
  device text check (length(device) <= 60)
);
create index on app_errors (user_id, at desc);
revoke all on app_errors from anon, authenticated;
grant select on app_errors to authenticated;
alter table app_errors enable row level security;

create function is_app_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;
-- Cada pessoa vê as próprias falhas; quem cuida do app vê todas.
create policy app_errors_read on app_errors for select
  using (user_id = auth.uid() or is_app_admin());

create function log_error(
  p_source text, p_screen text, p_message text, p_detail text default null,
  p_release text default null, p_device text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  perform 1 from profiles where id = uid for update;
  delete from app_errors where at < now() - interval '30 days';
  -- Uma tela em laço de erro não enche o banco.
  if (select count(*) from app_errors where user_id = uid and at > now() - interval '1 hour') >= 20 then
    return false;
  end if;
  insert into app_errors (user_id, source, screen, message, detail, release, device)
  values (uid, p_source, left(p_screen, 120), left(p_message, 300), left(p_detail, 1500),
          left(p_release, 40), left(p_device, 60));
  return true;
end $$;

-- ---------- Privilégios ----------
revoke all on function mark_active, track_activity from public, anon, authenticated;
revoke all on function update_my_name, is_app_admin, log_error from public, anon;
grant execute on function update_my_name, is_app_admin, log_error to authenticated;

-- ---------- Fotos (não existe no banco dos testes) ----------
do $$
begin
  if to_regclass('storage.buckets') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('avatars', 'avatars', false, 307200, array['image/jpeg'])
  on conflict (id) do nothing;
  -- Por enquanto, só a própria pessoa lê, envia e apaga a própria foto.
  execute $p$create policy avatars_read on storage.objects for select to authenticated
    using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  execute $p$create policy avatars_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  execute $p$create policy avatars_delete on storage.objects for delete to authenticated
    using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
end $$;
