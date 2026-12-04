-- Aurevo: links secretos. (1) Lista de compras por link, para quem não tem conta; (2) assinatura do
-- calendário em apps externos.
--
-- O link vale como uma senha: o endereço traz 256 bits aleatórios e o banco guarda só o hash (SHA-256).
-- Quem criou revoga na hora; a lista por link vence em até 30 dias. Quem abre o link vê só aquela lista
-- (e, se foi permitido, marca itens): nenhuma outra tabela fica ao alcance de quem não tem conta.

create table list_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  space_id uuid not null references spaces(id) on delete cascade,
  -- Uma das listas fixas ou o id de uma lista criada.
  list text not null check (list in ('market', 'house', 'wishes')
    or list ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- Quem abre o link pode marcar os itens como comprados?
  can_edit boolean not null default false,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at and expires_at <= created_at + interval '31 days')
);
create index on list_links (owner_id, created_at desc);

create table calendar_feeds (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on calendar_feeds (owner_id, created_at desc);

-- Tetos: 10 links de lista e 3 assinaturas de calendário ativos por pessoa.
create function share_link_limits() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_table_name = 'list_links' then
    if (select count(*) from list_links where owner_id = new.owner_id and revoked_at is null and expires_at > now()) >= 10 then
      raise exception 'too_many_links' using errcode = '23514';
    end if;
  elsif (select count(*) from calendar_feeds where owner_id = new.owner_id and revoked_at is null) >= 3 then
    raise exception 'too_many_links' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function share_link_limits() from public, anon, authenticated;
create trigger list_links_limit before insert on list_links for each row execute function share_link_limits();
create trigger calendar_feeds_limit before insert on calendar_feeds for each row execute function share_link_limits();

revoke all on list_links, calendar_feeds from anon, authenticated;
grant select, delete, insert (owner_id, space_id, list, token_hash, can_edit, expires_at), update (revoked_at)
  on list_links to authenticated;
grant select, delete, insert (owner_id, token_hash), update (revoked_at) on calendar_feeds to authenticated;
alter table list_links enable row level security;
alter table calendar_feeds enable row level security;
create policy list_links_own on list_links for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and is_member(space_id));
create policy calendar_feeds_own on calendar_feeds for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ---------- Leitura e marcação pelo link (sem conta) ----------
-- Itens da lista que o link alcança: os do espaço, daquela lista, que não são privados de outra pessoa.
create function shared_list_view(p_hash text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare link list_links;
begin
  select * into link from list_links
   where token_hash = p_hash and revoked_at is null and expires_at > now();
  if not found then return null; end if;
  return jsonb_build_object(
    'list', link.list,
    'name', (select l.name from lists l where l.id::text = link.list and l.space_id = link.space_id and l.deleted_at is null),
    'can_edit', link.can_edit,
    'expires_at', link.expires_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'title', i.title, 'quantity', i.data->>'quantity', 'done', i.done_at is not null
      ) order by i.done_at is not null, i.created_at)
      from (select * from items
             where space_id = link.space_id and kind = 'list_item' and deleted_at is null
               and data->>'list' = link.list
               and (visibility <> 'private' or owner_id = link.owner_id)
             order by created_at limit 300) i), '[]'));
end $$;

create function shared_list_toggle(p_hash text, p_item uuid, p_done boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare link list_links;
begin
  select * into link from list_links
   where token_hash = p_hash and revoked_at is null and expires_at > now() and can_edit;
  if not found then return false; end if;
  update items set done_at = case when p_done then now() else null end
   where id = p_item and space_id = link.space_id and kind = 'list_item' and deleted_at is null
     and data->>'list' = link.list
     and (visibility <> 'private' or owner_id = link.owner_id);
  return found;
end $$;

-- ---------- Assinatura do calendário ----------
-- Só o que é da própria pessoa que criou a assinatura (nunca o que outras pessoas compartilharam).
create function calendar_feed_events(p_hash text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare feed calendar_feeds;
begin
  select * into feed from calendar_feeds where token_hash = p_hash and revoked_at is null;
  if not found then return null; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'title', i.title, 'due_at', i.due_at, 'data', i.data)
                     order by i.due_at)
    from (select * from items
           where owner_id = feed.owner_id and kind in ('task', 'bill') and done_at is null
             and deleted_at is null and due_at is not null
           order by due_at limit 2000) i), '[]');
end $$;

revoke all on function shared_list_view, shared_list_toggle, calendar_feed_events from public;
grant execute on function shared_list_view, shared_list_toggle, calendar_feed_events to anon, authenticated;
