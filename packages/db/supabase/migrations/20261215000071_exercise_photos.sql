-- Aurevo: foto própria de um exercício (RN-214). Cada pessoa pode guardar uma foto sua para qualquer
-- exercício, do catálogo ou criado por ela (a foto da postura certa, do aparelho da academia...).
-- A foto é só de quem a guardou: nem o Casal, nem a Família, nem quem recebe uma ficha a veem.
--
-- O arquivo fica no armazenamento privado (uma pasta por pessoa e exercício); aqui fica só o
-- caminho dele, uma linha por pessoa e exercício. Uma foto nova troca a anterior. Vídeo não.

create table exercise_photos (
  user_id uuid not null references profiles(id) on delete cascade,
  -- A chave do catálogo ("supino-reto") ou o id do exercício criado pela pessoa.
  exercise text not null check (exercise ~ '^[a-z0-9][a-z0-9-]{0,59}$'),
  path text not null check (length(path) between 1 and 200),
  updated_at timestamptz not null default now(),
  primary key (user_id, exercise)
);
-- Só se lê (pela RLS); quem grava é a função.
revoke all on exercise_photos from anon, authenticated;
grant select on exercise_photos to authenticated;
alter table exercise_photos enable row level security;
create policy exercise_photos_own_read on exercise_photos for select
  using (user_id = (select auth.uid()));

-- Guarda o caminho da foto que o aparelho acabou de enviar e devolve o caminho da anterior (para o
-- app apagar o arquivo velho), ou nulo se não havia. O arquivo só pode estar na pasta da própria
-- pessoa e do próprio exercício. No máximo 100 fotos por pessoa.
create function set_exercise_photo(p_exercise text, p_path text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); old text;
begin
  if p_exercise is null or p_exercise !~ '^[a-z0-9][a-z0-9-]{0,59}$' then raise exception 'invalid_exercise'; end if;
  if p_path is null or left(p_path, length(uid::text || '/' || p_exercise || '/')) <> uid::text || '/' || p_exercise || '/' then
    raise exception 'invalid_path';
  end if;
  perform 1 from profiles where id = uid for update;
  select path into old from exercise_photos where user_id = uid and exercise = p_exercise;
  if old is null and (select count(*) from exercise_photos where user_id = uid) >= 100 then
    raise exception 'too_many_photos';
  end if;
  insert into exercise_photos (user_id, exercise, path) values (uid, p_exercise, p_path)
  on conflict (user_id, exercise) do update set path = excluded.path, updated_at = now();
  return old;
end $$;

-- Tira a foto e devolve o caminho dela, para o app apagar o arquivo.
create function clear_exercise_photo(p_exercise text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); old text;
begin
  delete from exercise_photos where user_id = uid and exercise = p_exercise returning path into old;
  return old;
end $$;

revoke all on function set_exercise_photo, clear_exercise_photo from public, anon;
grant execute on function set_exercise_photo, clear_exercise_photo to authenticated;

-- A versão dos dados sobe para a própria pessoa: o outro aparelho dela passa a mostrar (ou a tirar) a foto.
create function bump_exercise_photos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform bump_versions(array[coalesce(new.user_id, old.user_id)]);
  return null;
end $$;
revoke all on function bump_exercise_photos() from public, anon, authenticated;
create trigger bump after insert or update or delete on exercise_photos
  for each row execute function bump_exercise_photos();

-- ---------- Fotos dos exercícios (não existe no banco dos testes) ----------
do $$
begin
  if to_regclass('storage.buckets') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('exercise-photos', 'exercise-photos', false, 307200, array['image/jpeg'])
  on conflict (id) do nothing;
  -- Pasta: pessoa/exercício/arquivo. Cada um só alcança a própria pasta.
  execute $p$create policy exercise_photos_read on storage.objects for select to authenticated
    using (bucket_id = 'exercise-photos' and (storage.foldername(objects.name))[1] = (select auth.uid())::text)$p$;
  execute $p$create policy exercise_photos_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'exercise-photos' and (storage.foldername(objects.name))[1] = (select auth.uid())::text)$p$;
  execute $p$create policy exercise_photos_delete on storage.objects for delete to authenticated
    using (bucket_id = 'exercise-photos' and (storage.foldername(objects.name))[1] = (select auth.uid())::text)$p$;
end $$;
