-- Aurevo: anotação em cada dia de um hábito e imagem do item (ilustração ou foto).

-- ---------- Anotações ----------
-- Ficam à parte das marcações para só quem escreveu poder ler, mesmo num hábito compartilhado.
create table habit_notes (
  item_id uuid not null references items(id) on delete cascade,
  day date not null,
  user_id uuid not null references profiles(id) on delete cascade,
  note text not null check (length(note) between 1 and 200),
  primary key (item_id, day, user_id)
);
create index on habit_notes (user_id);
revoke all on habit_notes from anon, authenticated;
grant select on habit_notes to authenticated;
alter table habit_notes enable row level security;
create policy habit_notes_own on habit_notes for select using (user_id = auth.uid());

-- Desmarcar o dia leva a anotação junto.
create function drop_habit_note() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from habit_notes
   where item_id = old.item_id and day = old.day and user_id = old.user_id;
  return null;
end $$;
create trigger habit_checks_drop_note after delete on habit_checks
  for each row execute function drop_habit_note();

-- Quantidade e, se vier, a anotação. Sem anotação, a que havia continua; texto vazio apaga.
-- A versão anterior do app chama sem p_note.
drop function set_habit_amount(uuid, date, int);
create function set_habit_amount(p_item uuid, p_day date, p_amount int, p_note text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); wanted text := trim(p_note);
begin
  if p_day > (now() at time zone 'America/Sao_Paulo')::date then return false; end if;
  perform 1 from items
   where id = p_item and kind = 'habit' and deleted_at is null
     and is_member(space_id) and (owner_id = uid or visibility = 'shared')
     for share;
  if not found then return false; end if;
  insert into habit_checks (item_id, day, user_id, amount)
  values (p_item, p_day, uid, p_amount)
  on conflict (item_id, day, user_id) do update set amount = excluded.amount;
  if wanted = '' then
    delete from habit_notes where item_id = p_item and day = p_day and user_id = uid;
  elsif wanted is not null then
    insert into habit_notes (item_id, day, user_id, note) values (p_item, p_day, uid, wanted)
    on conflict (item_id, day, user_id) do update set note = excluded.note;
  end if;
  return true;
end $$;

-- ---------- Imagem do item ----------
-- data->>'image': "art:nome" (galeria do app) ou "photo:dono/item/arquivo.jpg".
alter table items add constraint item_image_is_valid check (
  not coalesce(data ? 'image', false) or coalesce(
    jsonb_typeof(data->'image') = 'string' and (
      data->>'image' ~ '^art:[a-z-]{1,30}$'
      or data->>'image' ~ '^photo:[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]{1,20}\.jpg$'), false));

-- p_image nulo tira a imagem. Foto, só quem criou, e só da pasta daquele item.
create function set_item_image(p_item uuid, p_image text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); item items%rowtype;
begin
  select * into item from items
   where id = p_item and kind in ('habit','list_item','task') and deleted_at is null
     and is_member(space_id) and (owner_id = uid or visibility = 'shared')
     for update;
  if not found then return false; end if;
  if p_image like 'photo:%' and (item.owner_id is distinct from uid
       or p_image not like 'photo:' || uid || '/' || item.id || '/%') then
    return false;
  end if;
  -- A foto é de quem criou: outra pessoa não a troca nem a tira.
  if item.data->>'image' like 'photo:%' and item.owner_id is distinct from uid then return false; end if;
  update items
     set data = case when p_image is null then data - 'image'
                     else data || jsonb_build_object('image', p_image) end
   where id = item.id;
  return true;
end $$;

-- Quando a pessoa exclui a conta, a foto dela sai dos hábitos que ficam.
create function strip_orphan_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.data := new.data - 'image';
  return new;
end $$;
create trigger items_orphan_photo before update of owner_id on items
  for each row when (new.owner_id is null and old.owner_id is not null
                     and new.data->>'image' like 'photo:%')
  execute function strip_orphan_photo();

-- ---------- Privilégios ----------
revoke all on function drop_habit_note, strip_orphan_photo from public, anon, authenticated;
revoke all on function set_habit_amount, set_item_image from public, anon;
grant execute on function set_habit_amount, set_item_image to authenticated;

-- ---------- Fotos de hábitos (não existe no banco dos testes) ----------
do $$
begin
  if to_regclass('storage.buckets') is null then return; end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('habit-photos', 'habit-photos', false, 307200, array['image/jpeg'])
  on conflict (id) do nothing;
  -- Pasta: dono/item/arquivo. Lê quem é dono ou quem enxerga um item do mesmo dono que usa
  -- justamente aquele arquivo (a subconsulta passa pela RLS de items).
  execute $p$create policy habit_photos_read on storage.objects for select to authenticated
    using (bucket_id = 'habit-photos' and (
      (storage.foldername(objects.name))[1] = auth.uid()::text
      or exists (select 1 from public.items i
                  where i.deleted_at is null
                    and i.owner_id::text = (storage.foldername(objects.name))[1]
                    and i.id::text = (storage.foldername(objects.name))[2]
                    and i.data->>'image' = 'photo:' || objects.name)))$p$;
  execute $p$create policy habit_photos_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'habit-photos'
      and (storage.foldername(objects.name))[1] = auth.uid()::text
      and exists (select 1 from public.items i
                   where i.id::text = (storage.foldername(objects.name))[2]
                     and i.owner_id = auth.uid() and i.deleted_at is null))$p$;
  execute $p$create policy habit_photos_delete on storage.objects for delete to authenticated
    using (bucket_id = 'habit-photos' and (storage.foldername(objects.name))[1] = auth.uid()::text)$p$;
end $$;
