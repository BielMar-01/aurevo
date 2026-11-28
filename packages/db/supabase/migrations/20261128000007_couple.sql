-- Aurevo: espaço do Casal (convite, itens compartilhados, acerto) e exclusão de conta.
-- Decisões: Casal tem 2 pessoas; quem entra vê o que está compartilhado no espaço;
-- excluir a conta apaga o que é pessoal e mantém o compartilhado como "ex-membro" (RN-003).

-- ---------- Itens de quem excluiu a conta ----------
alter table items alter column owner_id drop not null;   -- nulo = "ex-membro"

-- As exceções são ligadas só dentro das funções abaixo (set_config local à transação).
create or replace function guard_item_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if new.kind <> old.kind
     or (new.owner_id is distinct from old.owner_id
         -- coalesce: sem ele, a configuração ausente (nula) deixaria a troca passar.
         and not (new.owner_id is null
                  and coalesce(current_setting('aurevo.erasing', true), '') = 'on'))
     or (new.space_id <> old.space_id
         and current_setting('aurevo.moving', true) is distinct from old.id::text) then
    raise exception 'immutable_column';
  end if;
  -- RN-035: só o dono muda quem vê o item.
  if new.visibility <> old.visibility and uid is distinct from old.owner_id then
    raise exception 'only_owner_changes_visibility';
  end if;
  -- RN-034: excluir é só de quem criou ou do Dono do espaço. Numa lista compartilhada,
  -- qualquer membro tira itens (a exclusão é lógica).
  if new.deleted_at is distinct from old.deleted_at and uid is distinct from old.owner_id
     and not (old.kind = 'list_item' and old.visibility = 'shared' and is_member(old.space_id))
     and not exists (select 1 from spaces where id = old.space_id and owner_id = uid) then
    raise exception 'only_owner_deletes';
  end if;
  new.updated_at := now();
  return new;
end $$;

-- ---------- Marcar: agora também o que a outra pessoa compartilhou ----------
create or replace function set_item_done(p_item uuid, p_done_at timestamptz, p_next_id uuid default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); item items%rowtype;
begin
  select * into item from items
   where id = p_item and kind in ('task','list_item') and deleted_at is null
     and is_member(space_id) and (owner_id = uid or visibility = 'shared')
     for update;
  if not found then return false; end if;
  update items set done_at = p_done_at, updated_at = now() where id = item.id;

  if p_done_at is null then
    -- Remove a próxima só se ninguém mexeu nela.
    delete from items n
     where n.previous_task_id = item.id and n.owner_id is not distinct from item.owner_id
       and n.space_id = item.space_id
       and n.done_at is null and n.deleted_at is null
       and n.title = item.title and n.data = item.data
       and not exists (select 1 from items m where m.previous_task_id = n.id);
  -- Uma próxima já excluída conta como existente: a pessoa encerrou a repetição.
  elsif item.kind = 'task' and item.data ? 'repeat'
        and not exists (select 1 from items
                         where previous_task_id = item.id
                           and owner_id is not distinct from item.owner_id) then
    insert into items (id, space_id, owner_id, kind, visibility, title, due_at, data,
                       created_at, previous_task_id)
    -- Sem id do aparelho (versão antiga guardada offline), o banco gera um.
    -- A próxima continua sendo de quem criou a tarefa.
    values (coalesce(p_next_id, gen_random_uuid()), item.space_id, item.owner_id, 'task',
            item.visibility, item.title,
            next_task_due(item.due_at, item.data->>'repeat',
                          (item.data->>'repeat_day')::int, p_done_at),
            item.data, p_done_at, item.id)
    on conflict do nothing;
  end if;
  return true;
end $$;

-- ---------- Espaço do casal ----------
-- Criar espaço e convite agora é só pelas funções, que garantem um casal por pessoa
-- e códigos aleatórios.
drop policy spaces_insert on spaces;
revoke insert on spaces from authenticated;
drop policy invites_insert on invites;
revoke insert on invites from authenticated;

create function couple_of(p_user uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select s.id from spaces s join space_members m on m.space_id = s.id
   where s.kind = 'couple' and m.user_id = p_user and m.left_at is null
   limit 1;
$$;

create function partner_in(p_space uuid, p_user uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select user_id from space_members
   where space_id = p_space and left_at is null and user_id is not null and user_id <> p_user
   limit 1;
$$;

create function create_couple_space() returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); sp uuid;
begin
  perform 1 from profiles where id = uid for update;     -- dois toques não criam dois
  sp := couple_of(uid);
  if sp is null then
    insert into spaces (kind, name, owner_id) values ('couple', 'Casal', uid) returning id into sp;
  end if;
  return sp;
end $$;

-- Um convite aberto por vez: gerar outro cancela o anterior.
create function create_invite(p_space uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid());
  new_code text := '';
  i int;
begin
  perform 1 from spaces where id = p_space and kind = 'couple' for update;
  if not found or not can_invite(p_space) then raise exception 'cannot_invite'; end if;
  if partner_in(p_space, uid) is not null then raise exception 'space_full'; end if;
  -- Os 8 últimos bytes do UUID v4: 5 bits de cada um (o primeiro tem 2 bits fixos).
  for i in 8..15 loop
    new_code := new_code || substr(alphabet,
      1 + ((get_byte(bytes, i) # (get_byte(bytes, i - 8))) & 31), 1);
  end loop;
  new_code := 'AUR-' || new_code;
  update invites set revoked_at = now()
   where space_id = p_space and used_at is null and revoked_at is null;
  insert into invites (space_id, created_by, code) values (p_space, uid, new_code);
  return new_code;
end $$;

create or replace function accept_invite(p_code text, p_shares jsonb default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  inv invites%rowtype;
  sp  spaces%rowtype;
  nm  text;
  k   text;
  cap int;
  current_couple uuid;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select display_name into nm from profiles where id = uid for update;
  select * into inv from invites where code = upper(p_code) for update;
  if not found then raise exception 'invite_invalid'; end if;
  if inv.revoked_at is not null or inv.used_at is not null or inv.expires_at <= now() then
    raise exception 'invite_unavailable';
  end if;
  -- Trava o espaço para dois aceites simultâneos não furarem o limite.
  select * into sp from spaces where id = inv.space_id for update;
  -- Quem convidou precisa continuar podendo convidar.
  if sp.kind = 'personal' or not exists (
       select 1 from space_members where space_id = sp.id and user_id = inv.created_by
         and left_at is null and role in ('owner','guardian')) then
    raise exception 'invite_unavailable';
  end if;
  if exists (select 1 from space_members
              where space_id = sp.id and user_id = uid and left_at is null) then
    raise exception 'already_member';
  end if;
  cap := coalesce((sp.settings->>'max_members')::int, case when sp.kind = 'couple' then 2 end);
  if cap is not null and (select count(*) from space_members
                          where space_id = sp.id and left_at is null and user_id is not null) >= cap then
    raise exception 'space_full';
  end if;
  if sp.kind = 'couple' then
    current_couple := couple_of(uid);
    if current_couple is not null then
      -- Um espaço criado e ainda vazio é descartado; com gente ou itens, é preciso sair antes.
      if partner_in(current_couple, uid) is not null or exists (
           select 1 from items where space_id = current_couple and deleted_at is null) then
        raise exception 'already_in_couple';
      end if;
      delete from spaces where id = current_couple;
    end if;
  end if;
  -- Quem volta entra como Membro: o papel antigo não é recuperado.
  insert into space_members (space_id, user_id, display_name, role)
  values (sp.id, uid, coalesce(nm, 'Membro'), 'member')
  on conflict (space_id, user_id) do update
    set left_at = null, role = 'member', joined_at = now();
  for k in select jsonb_object_keys(coalesce(p_shares, '{}')) loop
    insert into space_shares (space_id, user_id, key, enabled)
    values (sp.id, uid, k, coalesce((p_shares->>k)::boolean, false))
    on conflict (space_id, user_id, key) do update set enabled = excluded.enabled;
  end loop;
  update invites set used_at = now(), used_by = uid where id = inv.id;
  return sp.id;
end $$;

-- Interna: tira a pessoa de um espaço compartilhado. Quem fica vira Dono; sem ninguém,
-- o espaço é apagado.
create function remove_from_space(p_space uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare other uuid;
begin
  perform 1 from spaces where id = p_space for update;
  other := partner_in(p_space, p_user);
  if other is null then
    delete from spaces where id = p_space;
    return;
  end if;
  if exists (select 1 from spaces where id = p_space and owner_id = p_user) then
    update spaces set owner_id = other where id = p_space;
    update space_members set role = 'owner' where space_id = p_space and user_id = other;
  end if;
  update space_members set left_at = now(), role = 'member'
   where space_id = p_space and user_id = p_user;
  update space_shares set enabled = false where space_id = p_space and user_id = p_user;
  update invites set revoked_at = now()
   where space_id = p_space and created_by = p_user and used_at is null and revoked_at is null;
end $$;

create function leave_couple(p_space uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  if not exists (select 1 from spaces s join space_members m on m.space_id = s.id
                  where s.id = p_space and s.kind = 'couple'
                    and m.user_id = uid and m.left_at is null) then
    raise exception 'not_a_member';
  end if;
  perform remove_from_space(p_space, uid);
end $$;

-- Muda um item entre "Só você" (espaço Pessoal) e o Casal. Só quem criou.
create function move_item(p_item uuid, p_shared boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); item items%rowtype; target uuid;
begin
  select * into item from items
   where id = p_item and owner_id = uid and kind in ('task','list_item') and deleted_at is null
     and is_member(space_id)
     for update;
  if not found or p_shared is null then return false; end if;
  target := case when p_shared then couple_of(uid) else personal_space_of(uid) end;
  if target is null then return false; end if;
  perform set_config('aurevo.moving', item.id::text, true);
  update items set space_id = target,
                   visibility = (case when p_shared then 'shared' else 'private' end)::visibility
   where id = item.id;
  perform set_config('aurevo.moving', '', true);
  return true;
end $$;

-- ---------- Despesas e acerto do casal (RN-073) ----------
-- A despesa continua privada na tabela. A outra pessoa só recebe, pelas funções abaixo,
-- valor, data, categoria, descrição e quem pagou.
alter table transactions
  add column couple_space_id uuid references spaces(id) on delete set null,
  add constraint couple_expense_is_whole check (
    couple_space_id is null or (kind = 'expense' and split is null));
create index on transactions (couple_space_id) where couple_space_id is not null;

create table couple_settlements (      -- "marcado como acertado": a Aurevo não move dinheiro
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  from_user uuid not null references profiles(id),
  to_user uuid not null references profiles(id),
  amount_cents bigint not null check (amount_cents > 0),
  created_at timestamptz not null default now()
);
create index on couple_settlements (space_id);
alter table couple_settlements enable row level security;     -- sem política: só por função
revoke all on couple_settlements from anon, authenticated;

-- Interna: a outra pessoa e desde quando este par existe.
create function require_pair(p_space uuid, p_user uuid, out partner uuid, out since timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from spaces s join space_members m on m.space_id = s.id
                  where s.id = p_space and s.kind = 'couple'
                    and m.user_id = p_user and m.left_at is null) then
    raise exception 'not_a_member';
  end if;
  partner := partner_in(p_space, p_user);
  if partner is null then raise exception 'no_partner'; end if;
  select max(joined_at) into since from space_members
   where space_id = p_space and user_id in (p_user, partner);
end $$;

-- Interna: despesas do par atual. O que veio antes dele não entra.
create function pair_expenses(p_space uuid, p_user uuid, p_partner uuid, p_since timestamptz)
returns setof transactions language sql stable security definer set search_path = public as $$
  select * from transactions
   where couple_space_id = p_space and deleted_at is null
     and owner_id in (p_user, p_partner) and created_at >= p_since;
$$;

create function couple_expenses(p_space uuid)
returns table (id uuid, mine boolean, amount_cents bigint, occurred_on date,
               category text, description text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare uid uuid := require_user(); pair record;
begin
  pair := require_pair(p_space, uid);
  return query
    select t.id, t.owner_id = uid, -t.amount_cents, t.occurred_on, t.category, t.description
      from pair_expenses(p_space, uid, pair.partner, pair.since) t
     order by t.occurred_on desc, t.created_at desc
     limit 200;
end $$;

-- Por mês: quanto cada um pagou e o que falta acertar (positivo = a outra pessoa me deve).
-- Metade da diferença, sem fração de centavo, menos o que já foi marcado como acertado.
create function couple_balances(p_space uuid)
returns table (month date, my_cents bigint, partner_cents bigint, pending_cents bigint)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare uid uuid := require_user(); pair record;
begin
  pair := require_pair(p_space, uid);
  return query
    with paid as (
      select date_trunc('month', t.occurred_on)::date as m,
             coalesce(sum(-t.amount_cents) filter (where t.owner_id = uid), 0)::bigint as mine,
             coalesce(sum(-t.amount_cents) filter (where t.owner_id <> uid), 0)::bigint as theirs
        from pair_expenses(p_space, uid, pair.partner, pair.since) t
       group by 1),
    settled as (
      select s.month as m,
             sum(case when s.to_user = uid then s.amount_cents else -s.amount_cents end)::bigint
               as received
        from couple_settlements s
       where s.space_id = p_space and s.created_at >= pair.since
         and s.from_user in (uid, pair.partner) and s.to_user in (uid, pair.partner)
       group by 1)
    select m, coalesce(paid.mine, 0), coalesce(paid.theirs, 0),
           ((coalesce(paid.mine, 0) - coalesce(paid.theirs, 0)) / 2
             - coalesce(settled.received, 0))::bigint
      from paid full join settled using (m)
     order by m desc;
end $$;

-- p_expected é o valor que a pessoa viu: se mudou nesse meio-tempo, nada é gravado.
create function settle_couple(p_space uuid, p_month date, p_expected bigint)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); pair record; pending bigint;
begin
  perform 1 from spaces where id = p_space for update;
  pair := require_pair(p_space, uid);
  select b.pending_cents into pending from couple_balances(p_space) b where b.month = p_month;
  if coalesce(pending, 0) = 0 then return; end if;          -- já acertado
  if pending is distinct from p_expected then raise exception 'settlement_changed'; end if;
  insert into couple_settlements (space_id, month, from_user, to_user, amount_cents)
  values (p_space, p_month,
          case when pending > 0 then pair.partner else uid end,
          case when pending > 0 then uid else pair.partner end,
          abs(pending));
end $$;

create function set_couple_expense(p_transaction uuid, p_couple boolean)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); t transactions%rowtype; sp uuid;
begin
  select * into t from transactions
   where id = p_transaction and owner_id = uid and deleted_at is null for update;
  if not found then raise exception 'transaction_not_found'; end if;
  if t.kind <> 'expense' or t.split is not null then
    raise exception 'invalid_couple_expense';
  end if;
  if p_couple then
    sp := couple_of(uid);
    if sp is null or partner_in(sp, uid) is null then raise exception 'no_partner'; end if;
  end if;
  update transactions set couple_space_id = sp where id = t.id;
end $$;

-- add_entry ganha "despesa do casal". O parâmetro tem padrão, então chamadas antigas valem.
drop function add_entry(uuid, uuid, tx_kind, bigint, date, text, text, text, bigint);
create function add_entry(
  p_op uuid, p_account uuid, p_kind tx_kind, p_amount bigint, p_day date,
  p_category text, p_description text default null,
  p_debtor text default null, p_other bigint default 0, p_couple boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); new_id uuid; debtor text := nullif(trim(p_debtor), '');
begin
  if p_op is null then raise exception 'operation_required'; end if;
  select id into new_id from transactions where client_op_id = p_op and owner_id = uid;
  if found then return new_id; end if;                    -- reenvio
  if p_kind is null or p_kind not in ('income','expense') then raise exception 'invalid_kind'; end if;
  perform require_valid_entry(p_amount, p_day);
  perform require_own_account(p_account, uid);
  if nullif(trim(p_category), '') is null then raise exception 'category_required'; end if;
  if coalesce(p_other, 0) <> 0 or debtor is not null then
    if p_kind <> 'expense' or debtor is null or coalesce(p_other, 0) <= 0 or p_other > p_amount then
      raise exception 'invalid_split';
    end if;
    -- Já dividida com alguém: o acerto do casal contaria duas vezes.
    if p_couple then raise exception 'invalid_couple_expense'; end if;
  end if;

  insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                            category, description, split, client_op_id)
  values (personal_space_of(uid), uid, p_account, p_kind,
          case when p_kind = 'expense' then -p_amount else p_amount end, p_day,
          left(trim(p_category), 40), left(nullif(trim(p_description), ''), 200),
          case when debtor is not null
               then jsonb_build_object('with', debtor, 'other_cents', p_other) end,
          p_op)
  returning id into new_id;

  if debtor is not null then
    insert into receivables (owner_id, debtor_name, amount_cents, reason, source_transaction_id)
    values (uid, left(debtor, 80), p_other,
            coalesce(left(nullif(trim(p_description), ''), 200), trim(p_category)), new_id);
  end if;
  if p_couple then perform set_couple_expense(new_id, true); end if;
  return new_id;
end $$;

-- ---------- Excluir a conta (RN-003) ----------
create function delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); sp uuid;
begin
  perform set_config('aurevo.erasing', 'on', true);

  -- Sai dos espaços compartilhados: quem fica assume; espaço sem ninguém é apagado.
  for sp in
    select s.id from spaces s
     where s.kind <> 'personal' and (s.owner_id = uid or exists (
             select 1 from space_members m
              where m.space_id = s.id and m.user_id = uid and m.left_at is null))
  loop
    perform remove_from_space(sp, uid);
  end loop;

  -- Dinheiro é pessoal: some inteiro, inclusive o que estava marcado como do casal.
  delete from couple_settlements where from_user = uid or to_user = uid;
  update receivables set source_transaction_id = null where owner_id = uid;
  delete from transactions where owner_id = uid;
  delete from receivables where owner_id = uid;
  delete from accounts where owner_id = uid;
  delete from inbox where user_id = uid;

  -- Tarefas e listas compartilhadas ficam no espaço, sem autor.
  update items i set owner_id = null
   where i.owner_id = uid and i.visibility = 'shared' and i.deleted_at is null
     and i.kind in ('task','list_item')
     and exists (select 1 from spaces s where s.id = i.space_id and s.kind <> 'personal');
  delete from items where owner_id = uid;
  delete from habit_checks where user_id = uid;

  delete from space_shares where user_id = uid;
  delete from invites where created_by = uid;
  update invites set used_by = null where used_by = uid;
  update point_ledger set approved_by = null where approved_by = uid;
  delete from spaces where owner_id = uid;                  -- o Pessoal
  update space_members
     set user_id = null, display_name = 'Ex-membro', pin_hash = null,
         left_at = coalesce(left_at, now())
   where user_id = uid;

  delete from auth.users where id = uid;                    -- leva o perfil junto
end $$;

revoke all on function couple_of, partner_in, remove_from_space, require_pair, pair_expenses
  from public, anon, authenticated;
revoke all on function create_couple_space, create_invite, leave_couple, move_item,
  couple_expenses, couple_balances, settle_couple, set_couple_expense, add_entry,
  delete_my_account from public, anon;
grant execute on function create_couple_space, create_invite, leave_couple, move_item,
  couple_expenses, couple_balances, settle_couple, set_couple_expense, add_entry,
  delete_my_account to authenticated;
