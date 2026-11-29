-- Aurevo: o que faltava no Casal. Divisão proporcional, acerto que dá para desfazer e registrar
-- nas contas, resumo por categoria (RN-033), contas, metas e hábitos compartilhados.

-- ---------- Divisão (RN-073) ----------
-- Cada despesa guarda a parte de quem pagou, em décimos de milésimo (5000 = metade), como
-- valia quando foi marcada. Mudar a regra depois não mexe no que já foi acertado.
alter table transactions
  add column couple_payer_bp int not null default 5000 check (couple_payer_bp between 0 and 10000);

-- Renda média dos 3 meses completos anteriores, contando só os meses com receita.
create function average_income(p_user uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(avg(total), 0) from (
    select sum(amount_cents) as total from transactions
     where owner_id = p_user and kind = 'income' and deleted_at is null
       and occurred_on >= date_trunc('month', now() at time zone 'America/Sao_Paulo') - interval '3 months'
       and occurred_on < date_trunc('month', now() at time zone 'America/Sao_Paulo')
     group by date_trunc('month', occurred_on)) months;
$$;

create function shares_enabled(p_space uuid, p_user uuid, p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_shares
                  where space_id = p_space and user_id = p_user and key = p_key and enabled);
$$;

create function couple_share_bp(p_space uuid, p_payer uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare split jsonb; partner uuid; mine numeric; theirs numeric;
begin
  select settings->'split' into split from spaces where id = p_space;
  if split->>'mode' = 'percent' then
    return coalesce((split->'shares'->>p_payer::text)::int, 5000);
  end if;
  if split->>'mode' = 'income' then
    partner := partner_in(p_space, p_payer);
    -- Sem o consentimento dos dois ou sem renda registrada, vale meio a meio.
    if partner is null or not shares_enabled(p_space, p_payer, 'income_for_split')
       or not shares_enabled(p_space, partner, 'income_for_split') then return 5000; end if;
    mine := average_income(p_payer);
    theirs := average_income(partner);
    if mine <= 0 or theirs <= 0 then return 5000; end if;
    return round(mine * 10000 / (mine + theirs));
  end if;
  return 5000;
end $$;

create function stamp_couple_share() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.couple_space_id is not null
     and (tg_op = 'INSERT' or new.couple_space_id is distinct from old.couple_space_id) then
    new.couple_payer_bp := couple_share_bp(new.couple_space_id, new.owner_id);
  end if;
  return new;
end $$;
create trigger transactions_couple_share before insert or update of couple_space_id on transactions
  for each row execute function stamp_couple_share();

alter table couple_settlements add column undone_at timestamptz;

-- p_my_percent: a minha parte nas despesas, no modo "percent". p_apply_open recalcula os
-- meses que ainda não têm nenhum acerto.
create function set_couple_split(
  p_space uuid, p_mode text, p_my_percent int default null, p_apply_open boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); pair record;
begin
  perform 1 from spaces where id = p_space for update;
  pair := require_pair(p_space, uid);
  if p_mode is null or p_mode not in ('equal','percent','income') then
    raise exception 'invalid_split_mode';
  end if;
  if p_mode = 'percent' and (p_my_percent is null or p_my_percent not between 0 and 100) then
    raise exception 'invalid_split_mode';
  end if;
  if p_mode = 'income' and not (shares_enabled(p_space, uid, 'income_for_split')
                                and shares_enabled(p_space, pair.partner, 'income_for_split')) then
    raise exception 'income_consent_missing';
  end if;
  update spaces set settings = jsonb_set(settings, '{split}',
      case p_mode when 'percent' then jsonb_build_object('mode', p_mode, 'shares',
             jsonb_build_object(uid::text, p_my_percent * 100,
                                pair.partner::text, 10000 - p_my_percent * 100))
           else jsonb_build_object('mode', p_mode) end)
   where id = p_space;
  if p_apply_open then
    update transactions t set couple_payer_bp = couple_share_bp(p_space, t.owner_id)
     where t.couple_space_id = p_space and t.deleted_at is null
       and t.owner_id in (uid, pair.partner) and t.created_at >= pair.since
       and not exists (select 1 from couple_settlements s
                        where s.space_id = p_space and s.undone_at is null and s.created_at >= pair.since
                          and s.month = date_trunc('month', t.occurred_on)::date);
  end if;
end $$;

create function couple_split_info(p_space uuid)
returns table (mode text, my_bp int, my_income_consent boolean, partner_income_consent boolean)
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := require_user(); pair record;
begin
  pair := require_pair(p_space, uid);
  return query
    select coalesce(s.settings->'split'->>'mode', 'equal'), couple_share_bp(p_space, uid),
           shares_enabled(p_space, uid, 'income_for_split'),
           shares_enabled(p_space, pair.partner, 'income_for_split')
      from spaces s where s.id = p_space;
end $$;

-- A parte da outra pessoa numa despesa, em centavos vezes 10000 (para somar sem arredondar).
drop function couple_expenses(uuid);
create function couple_expenses(p_space uuid, p_month date default null)
returns table (id uuid, mine boolean, amount_cents bigint, occurred_on date,
               category text, description text, my_part_cents bigint)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare uid uuid := require_user(); pair record;
begin
  pair := require_pair(p_space, uid);
  return query
    select t.id, t.owner_id = uid, -t.amount_cents, t.occurred_on, t.category, t.description,
           (case when t.owner_id = uid
                 then -t.amount_cents - (-t.amount_cents * (10000 - t.couple_payer_bp)) / 10000
                 else (-t.amount_cents * (10000 - t.couple_payer_bp)) / 10000 end)::bigint
      from pair_expenses(p_space, uid, pair.partner, pair.since) t
     where p_month is null or date_trunc('month', t.occurred_on)::date = p_month
     order by t.occurred_on desc, t.created_at desc
     limit 1000;
end $$;

create or replace function couple_balances(p_space uuid)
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
             coalesce(sum(-t.amount_cents) filter (where t.owner_id <> uid), 0)::bigint as theirs,
             -- O que me devem menos o que devo, sem arredondar a cada despesa.
             sum((case when t.owner_id = uid then 1 else -1 end)
                 * (-t.amount_cents) * (10000 - t.couple_payer_bp))::bigint as owed_bp
        from pair_expenses(p_space, uid, pair.partner, pair.since) t
       group by 1),
    settled as (
      select s.month as m,
             sum(case when s.to_user = uid then s.amount_cents else -s.amount_cents end)::bigint
               as received
        from couple_settlements s
       where s.space_id = p_space and s.created_at >= pair.since and s.undone_at is null
         and s.from_user in (uid, pair.partner) and s.to_user in (uid, pair.partner)
       group by 1)
    select m, coalesce(paid.mine, 0), coalesce(paid.theirs, 0),
           (coalesce(paid.owed_bp, 0) / 10000 - coalesce(settled.received, 0))::bigint
      from paid full join settled using (m)
     order by m desc;
end $$;

-- ---------- Acerto: registrar nas contas e desfazer ----------
alter table transactions add column settlement_id uuid;   -- sem chave: o acerto pode sumir com a conta do par
do $$
declare name text;
begin
  for name in select conname from pg_constraint
     where conrelid = 'transactions'::regclass and contype = 'c' and conname <> 'refund_is_money_back'
       and pg_get_constraintdef(oid) like '%reimbursement%' and pg_get_constraintdef(oid) like '%expense%'
  loop
    execute format('alter table transactions drop constraint %I', name);
  end loop;
end $$;
-- O pagamento de um acerto não é receita nem gasto: pode entrar ou sair.
alter table transactions add constraint sign_matches_kind check (
  (kind = 'expense' and amount_cents < 0)
  or (kind = 'income' and amount_cents > 0)
  or (kind = 'reimbursement' and (amount_cents > 0 or settlement_id is not null))
  or kind = 'transfer');
create unique index on transactions (settlement_id, owner_id)
  where settlement_id is not null and deleted_at is null;

create function check_settlement_account() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.settlement_id is not null
     and exists (select 1 from accounts where id = new.account_id and kind = 'credit_card') then
    raise exception 'invalid_account';
  end if;
  return new;
end $$;
create trigger transactions_settlement_account before insert or update of account_id on transactions
  for each row execute function check_settlement_account();

create function couple_settlement_list(p_space uuid)
returns table (id uuid, month date, amount_cents bigint, i_receive boolean, created_at timestamptz,
               my_payment boolean, partner_payment boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare uid uuid := require_user(); pair record;
begin
  pair := require_pair(p_space, uid);
  return query
    select s.id, s.month, s.amount_cents, s.to_user = uid, s.created_at,
           exists (select 1 from transactions t where t.settlement_id = s.id and t.owner_id = uid and t.deleted_at is null),
           exists (select 1 from transactions t where t.settlement_id = s.id and t.owner_id = pair.partner and t.deleted_at is null)
      from couple_settlements s
     where s.space_id = p_space and s.undone_at is null and s.created_at >= pair.since
       and s.from_user in (uid, pair.partner) and s.to_user in (uid, pair.partner)
     order by s.month desc, s.created_at desc;
end $$;

-- Interna: um acerto ativo do par atual.
create function require_settlement(p_settlement uuid, p_user uuid, out s couple_settlements, out partner uuid)
language plpgsql security definer set search_path = public as $$
declare pair record;
begin
  select * into s from couple_settlements c
   where c.id = p_settlement and c.undone_at is null and p_user in (c.from_user, c.to_user) for update;
  if not found then raise exception 'settlement_not_found'; end if;
  pair := require_pair(s.space_id, p_user);
  partner := pair.partner;
  if s.created_at < pair.since or partner not in (s.from_user, s.to_user) then
    raise exception 'settlement_not_found';
  end if;
end $$;

create function record_settlement_payment(p_op uuid, p_settlement uuid, p_account uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); found_one record; s couple_settlements;
begin
  if p_op is null then raise exception 'operation_required'; end if;
  if exists (select 1 from transactions where client_op_id = p_op and owner_id = uid) then return; end if;
  found_one := require_settlement(p_settlement, uid);
  s := found_one.s;
  if require_own_account(p_account, uid) = 'credit_card' then raise exception 'invalid_account'; end if;
  if exists (select 1 from transactions where settlement_id = s.id and owner_id = uid and deleted_at is null) then
    return;
  end if;
  insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                            description, client_op_id, settlement_id)
  values (personal_space_of(uid), uid, p_account, 'reimbursement',
          case when s.to_user = uid then s.amount_cents else -s.amount_cents end,
          (now() at time zone 'America/Sao_Paulo')::date,
          'Acerto do casal de ' || to_char(s.month, 'MM/YYYY'), p_op, s.id);
end $$;

-- Desfazer volta o valor para "a acertar". Se a outra pessoa já registrou na conta dela,
-- só ela pode tirar primeiro.
create function undo_settlement(p_settlement uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); found_one record; s couple_settlements;
begin
  found_one := require_settlement(p_settlement, uid);
  s := found_one.s;
  if exists (select 1 from transactions
              where settlement_id = s.id and owner_id = found_one.partner and deleted_at is null) then
    raise exception 'settlement_has_payment';
  end if;
  update transactions set deleted_at = now() where settlement_id = s.id and owner_id = uid;
  update couple_settlements set undone_at = now() where id = s.id;
end $$;

-- ---------- Só o resumo (RN-033) ----------
-- Total do mês por categoria dos gastos pessoais, só do que cada pessoa escolheu publicar.
create function couple_summaries(p_space uuid, p_month date)
returns table (mine boolean, category text, cents bigint)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare uid uuid := require_user(); pair record;
begin
  pair := require_pair(p_space, uid);
  if p_month < date_trunc('month', pair.since at time zone 'America/Sao_Paulo')::date then return; end if;
  return query
    with chosen as (
      select user_id, substr(key, 9) as category from space_shares
       where space_id = p_space and enabled and key like 'summary:%' and user_id in (uid, pair.partner))
    select c.user_id = uid, c.category,
           greatest(0, coalesce(sum(case
             when t.kind = 'expense' then -t.amount_cents - coalesce((t.split->>'other_cents')::bigint, 0)
             else -t.amount_cents end), 0))::bigint
      from chosen c
      left join transactions t
        on t.owner_id = c.user_id and t.category = c.category and t.deleted_at is null
       and (t.kind = 'expense' or t.refund_of is not null) and t.couple_space_id is null
       and date_trunc('month', t.occurred_on)::date = p_month
       and t.occurred_on <= (now() at time zone 'America/Sao_Paulo')::date
     group by c.user_id, c.category
     order by 1 desc, 2;
end $$;

-- ---------- O Dono pode remover a outra pessoa ----------
create function remove_couple_member(p_space uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); other uuid;
begin
  if not exists (select 1 from spaces where id = p_space and kind = 'couple' and owner_id = uid) then
    raise exception 'cannot_remove';
  end if;
  other := partner_in(p_space, uid);
  if other is null then raise exception 'cannot_remove'; end if;
  perform remove_from_space(p_space, other);
end $$;

-- ---------- Contas da casa ----------
alter table transactions drop constraint transactions_bill_id_fkey,
  add constraint transactions_bill_id_fkey foreign key (bill_id) references items(id) on delete set null;

-- Conta compartilhada tem quem paga (data.payer): é no dinheiro livre dessa pessoa que ela pesa.
create function check_bill_payer() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind <> 'bill' then return new; end if;
  if tg_op = 'UPDATE' and new.space_id = old.space_id
     and new.data->'payer' is not distinct from old.data->'payer'
     and new.visibility = old.visibility then
    return new;
  end if;
  if new.visibility = 'private' then
    if new.data ? 'payer' then raise exception 'invalid_payer'; end if;
  elsif new.data ? 'income' or not is_active_adult(new.space_id, new.data->>'payer') then
    raise exception 'invalid_payer';
  end if;
  return new;
end $$;
create trigger items_bill_payer before insert or update on items
  for each row execute function check_bill_payer();

create function share_bill(p_bill uuid, p_shared boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); bill items%rowtype; target uuid;
begin
  select * into bill from items
   where id = p_bill and owner_id = uid and kind = 'bill' and deleted_at is null and done_at is null
     and is_member(space_id) for update;
  if not found or p_shared is null or bill.data ? 'income' then return false; end if;
  target := case when p_shared then couple_of(uid) else personal_space_of(uid) end;
  if target is null then return false; end if;
  if target = bill.space_id then return true; end if;
  perform set_config('aurevo.moving', bill.id::text, true);
  update items set space_id = target,
         visibility = (case when p_shared then 'shared' else 'private' end)::visibility,
         data = case when p_shared then data || jsonb_build_object('payer', uid::text) else data - 'payer' end
   where id = bill.id;
  perform set_config('aurevo.moving', '', true);
  return true;
end $$;

-- Qualquer um do par paga a conta da casa; o gasto entra no acerto.
create or replace function pay_bill(p_bill uuid, p_account uuid, p_day date)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user(); bill items%rowtype; amount bigint; new_id uuid;
  incoming boolean; next_due timestamptz; couple uuid;
begin
  select * into bill from items
   where id = p_bill and kind = 'bill' and deleted_at is null
     and (owner_id = uid or (visibility = 'shared' and is_member(space_id))) for update;
  if not found then raise exception 'bill_not_found'; end if;
  if bill.done_at is not null then return null; end if;
  amount := (bill.data->>'amount_cents')::bigint;
  incoming := bill.data ? 'income';
  perform require_valid_entry(amount, p_day);
  if require_own_account(p_account, uid) = 'credit_card' and incoming then
    raise exception 'invalid_account';
  end if;
  if bill.visibility = 'shared' and partner_in(bill.space_id, uid) is not null
     and exists (select 1 from spaces where id = bill.space_id and kind = 'couple') then
    couple := bill.space_id;
  end if;
  insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                            category, description, bill_id, couple_space_id)
  values (personal_space_of(uid), uid, p_account,
          (case when incoming then 'income' else 'expense' end)::tx_kind,
          case when incoming then amount else -amount end, p_day,
          coalesce(bill.data->>'category', 'Outros'), left(bill.title, 200), bill.id, couple)
  returning id into new_id;
  update items set done_at = now() where id = bill.id;

  -- Uma seguinte já excluída conta como existente: a pessoa encerrou a repetição.
  if bill.data ? 'repeat' and not exists (
       select 1 from items where previous_bill_id = bill.id
          and owner_id is not distinct from bill.owner_id) then
    next_due := next_bill_due(bill.due_at, bill.data);
    if next_due is not null then
      insert into items (space_id, owner_id, kind, visibility, title, due_at, data, previous_bill_id)
      values (bill.space_id, bill.owner_id, 'bill', bill.visibility, bill.title, next_due,
              bill.data - 'paused', bill.id);
    end if;
  end if;
  return new_id;
end $$;

create or replace function delete_transaction(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); t transactions%rowtype;
begin
  select * into t from transactions where id = p_id and owner_id = uid for update;
  if not found then raise exception 'transaction_not_found'; end if;
  if t.deleted_at is not null then return; end if;

  if exists (select 1 from transactions r
              where r.deleted_at is null and r.refund_of in (
                select o.id from transactions o
                 where o.id = t.id or (o.installment_group = t.installment_group and o.owner_id = uid))) then
    raise exception 'has_refunds';
  end if;

  if t.installment_group is not null then
    update transactions set deleted_at = now()
     where installment_group = t.installment_group and owner_id = uid and deleted_at is null;
    return;
  end if;

  if exists (select 1 from receivables
              where source_transaction_id = t.id and settled_at is not null) then
    raise exception 'receivable_already_settled';
  end if;
  -- A parte a receber de uma despesa desfeita deixa de existir.
  delete from receivables where source_transaction_id = t.id;

  if t.transfer_id is not null then
    update transactions set deleted_at = now()
     where transfer_id = t.transfer_id and owner_id = uid;
    return;
  end if;
  update transactions set deleted_at = now() where id = t.id;
  -- Quem já saiu do espaço desfaz o próprio pagamento sem reabrir a conta dos outros.
  if t.bill_id is not null and exists (
       select 1 from items where id = t.bill_id and (owner_id = uid or is_member(space_id))) then
    update items set done_at = null where id = t.bill_id;
    -- Remove a seguinte só se ninguém mexeu nela; senão, as duas continuam valendo.
    delete from items n using items p
     where p.id = t.bill_id and n.previous_bill_id = p.id
       and n.owner_id is not distinct from p.owner_id and n.space_id = p.space_id
       and n.done_at is null and n.deleted_at is null
       and n.title = p.title and n.data = p.data - 'paused'
       and n.due_at = next_bill_due(p.due_at, p.data)
       and not exists (select 1 from transactions x where x.bill_id = n.id)
       and not exists (select 1 from items m where m.previous_bill_id = n.id);
  end if;
  if t.receivable_id is not null then
    update receivables set settled_at = null where id = t.receivable_id;
  end if;
end $$;

-- ---------- Metas compartilhadas ----------
alter table goals add column space_id uuid references spaces(id) on delete set null;
create index on goals (space_id) where space_id is not null;
-- Numa meta compartilhada, cada pessoa tem o próprio aporte planejado.
create table goal_plans (
  goal_id uuid not null references goals(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  monthly_cents bigint not null check (monthly_cents between 0 and 100000000000),
  primary key (goal_id, user_id)
);
alter table goal_contributions
  drop constraint goal_contributions_goal_id_owner_id_fkey,
  add constraint goal_contributions_goal_id_fkey foreign key (goal_id) references goals(id) on delete cascade;

drop view goal_progress;
create view goal_progress with (security_invoker = true) as
select g.id, g.owner_id, g.space_id, g.name, g.target_cents, g.monthly_cents, g.deadline, g.created_at,
       (g.initial_cents + coalesce(sum(c.amount_cents) filter (where t.id is not null), 0))::bigint
         as saved_cents,
       coalesce(sum(c.amount_cents) filter (
         where t.occurred_on >= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date), 0)::bigint
         as month_cents
  from goals g
  left join goal_contributions c on c.goal_id = g.id
  left join transactions t
    on t.transfer_id = c.transfer_id and t.amount_cents > 0 and t.deleted_at is null
 group by g.id;
revoke all on goal_progress from anon, authenticated;
grant select on goal_progress to authenticated;

revoke all on goal_plans from anon, authenticated;
grant select, insert, update, delete on goal_plans to authenticated;
alter table goal_plans enable row level security;
-- A subconsulta passa pela RLS de goals: só quem vê a meta.
create policy plans_read on goal_plans for select using (
  exists (select 1 from goals g where g.id = goal_id));
create policy plans_insert on goal_plans for insert with check (
  user_id = auth.uid() and exists (select 1 from goals g where g.id = goal_id and g.space_id is not null));
create policy plans_update on goal_plans for update
  using (user_id = auth.uid() and exists (select 1 from goals g where g.id = goal_id))
  with check (user_id = auth.uid());
create policy plans_delete on goal_plans for delete using (user_id = auth.uid());

drop policy goals_owner on goals;
create policy goals_read on goals for select using (
  case when space_id is null then owner_id = auth.uid() else is_member(space_id) end);
create policy goals_insert on goals for insert with check (
  owner_id = auth.uid() and (space_id is null or (is_member(space_id)
    and exists (select 1 from spaces s where s.id = space_id and s.kind in ('couple','family')))));
create policy goals_update on goals for update
  using (case when space_id is null then owner_id = auth.uid() else is_member(space_id) end)
  with check (case when space_id is null then owner_id = auth.uid() else is_member(space_id) end);
-- Excluir a compartilhada é de quem criou ou do Dono do espaço (RN-034).
create policy goals_delete on goals for delete using (
  case when space_id is null then owner_id = auth.uid()
       else is_member(space_id) and (owner_id = auth.uid()
            or exists (select 1 from spaces s where s.id = space_id and s.owner_id = auth.uid())) end);

-- Dono e espaço só mudam pelas funções.
revoke update on goals from authenticated;
grant update (name, target_cents, initial_cents, monthly_cents, deadline) on goals to authenticated;

create function share_goal(p_goal uuid, p_shared boolean) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); g goals%rowtype; target uuid;
begin
  select * into g from goals where id = p_goal and owner_id = uid for update;
  if not found or p_shared is null then raise exception 'goal_not_found'; end if;
  if p_shared then
    if g.space_id is not null then return; end if;
    target := couple_of(uid);
    if target is null then raise exception 'no_partner'; end if;
    update goals set space_id = target, monthly_cents = 0 where id = g.id;
    insert into goal_plans (goal_id, user_id, monthly_cents) values (g.id, uid, g.monthly_cents)
    on conflict (goal_id, user_id) do update set monthly_cents = excluded.monthly_cents;
  else
    if g.space_id is null then return; end if;
    if exists (select 1 from goal_contributions where goal_id = g.id and owner_id <> uid) then
      raise exception 'goal_has_others';
    end if;
    update goals set space_id = null, monthly_cents = coalesce(
      (select monthly_cents from goal_plans where goal_id = g.id and user_id = uid), 0)
     where id = g.id;
    delete from goal_plans where goal_id = g.id;
  end if;
end $$;

-- As metas dos meus espaços, somando só o que é de quem continua neles.
create function shared_goals()
returns table (id uuid, space_id uuid, name text, target_cents bigint, deadline date,
               saved_cents bigint, my_saved_cents bigint, my_month_cents bigint,
               my_monthly_cents bigint, planned_cents bigint, can_delete boolean, mine boolean)
language sql stable security definer set search_path = public as $$
  with moves as (
    select c.goal_id, c.owner_id, c.amount_cents, t.occurred_on
      from goal_contributions c
      join transactions t on t.transfer_id = c.transfer_id and t.amount_cents > 0 and t.deleted_at is null)
  select g.id, g.space_id, g.name, g.target_cents, g.deadline,
         (g.initial_cents + coalesce((select sum(m.amount_cents) from moves m
             join space_members sm on sm.space_id = g.space_id and sm.user_id = m.owner_id and sm.left_at is null
             where m.goal_id = g.id), 0))::bigint,
         (coalesce((select sum(amount_cents) from moves where goal_id = g.id and owner_id = auth.uid()), 0)
            + case when g.owner_id = auth.uid() then g.initial_cents else 0 end)::bigint,
         coalesce((select sum(amount_cents) from moves where goal_id = g.id and owner_id = auth.uid()
             and occurred_on >= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date), 0)::bigint,
         coalesce((select p.monthly_cents from goal_plans p where p.goal_id = g.id and p.user_id = auth.uid()), 0)::bigint,
         coalesce((select sum(p.monthly_cents) from goal_plans p
             join space_members sm on sm.space_id = g.space_id and sm.user_id = p.user_id and sm.left_at is null
             where p.goal_id = g.id), 0)::bigint,
         g.owner_id = auth.uid() or exists (select 1 from spaces s where s.id = g.space_id and s.owner_id = auth.uid()),
         g.owner_id = auth.uid()
    from goals g
   where g.space_id is not null and is_member(g.space_id)
   order by g.created_at;
$$;

create or replace function contribute_goal(
  p_op uuid, p_goal uuid, p_from uuid, p_to uuid, p_amount bigint, p_day date)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); pair uuid;
begin
  perform 1 from goals where id = p_goal
     and case when space_id is null then owner_id = uid else is_member(space_id) end for update;
  if not found then raise exception 'goal_not_found'; end if;
  if require_own_account(p_to, uid) <> 'savings' then raise exception 'savings_required'; end if;
  if require_own_account(p_from, uid) not in ('checking','wallet') then
    raise exception 'invalid_account';
  end if;
  pair := add_transfer(p_op, p_from, p_to, p_amount, p_day);   -- reenvio devolve a mesma
  insert into goal_contributions (goal_id, owner_id, transfer_id, amount_cents)
  values (p_goal, uid, pair, p_amount)
  on conflict (transfer_id) do nothing;
end $$;

-- Numa meta compartilhada, cada pessoa só retira o que ela mesma guardou.
create or replace function withdraw_goal(
  p_op uuid, p_goal uuid, p_from uuid, p_to uuid, p_amount bigint, p_day date)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); pair uuid; g goals%rowtype; available bigint;
begin
  select * into g from goals where id = p_goal
     and case when space_id is null then owner_id = uid else is_member(space_id) end for update;
  if not found then raise exception 'goal_not_found'; end if;
  if exists (select 1 from transactions where client_op_id = p_op and owner_id = uid) then return; end if;
  if require_own_account(p_from, uid) <> 'savings' then raise exception 'savings_required'; end if;
  if require_own_account(p_to, uid) not in ('checking','wallet') then
    raise exception 'invalid_account';
  end if;
  select coalesce(sum(c.amount_cents), 0) into available
    from goal_contributions c
    join transactions t on t.transfer_id = c.transfer_id and t.amount_cents > 0 and t.deleted_at is null
   where c.goal_id = g.id and c.owner_id = uid;
  if g.owner_id = uid then available := available + g.initial_cents; end if;
  if p_amount > available then raise exception 'withdraw_too_large'; end if;
  pair := add_transfer(p_op, p_from, p_to, p_amount, p_day);
  insert into goal_contributions (goal_id, owner_id, transfer_id, amount_cents)
  values (p_goal, uid, pair, -p_amount);
end $$;

-- ---------- Hábitos compartilhados: cada pessoa marca o próprio dia ----------
alter table habit_checks drop constraint habit_checks_pkey, add primary key (item_id, day, user_id);
drop policy habit_checks_insert on habit_checks;
create policy habit_checks_insert on habit_checks for insert with check (
  user_id = auth.uid() and exists (
    select 1 from items i
     where i.id = item_id and i.kind = 'habit' and i.deleted_at is null and is_member(i.space_id)
       and (i.owner_id = auth.uid() or i.visibility = 'shared')));
drop policy habit_checks_delete on habit_checks;
create policy habit_checks_delete on habit_checks for delete using (user_id = auth.uid());

create or replace function move_item_to(p_item uuid, p_to text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); item items%rowtype; target uuid;
begin
  select * into item from items
   where id = p_item and owner_id = uid and kind in ('task','list_item','habit') and deleted_at is null
     and is_member(space_id)
     for update;
  if not found then return false; end if;
  target := case p_to when 'personal' then personal_space_of(uid)
                      when 'couple' then couple_of(uid)
                      when 'family' then family_of(uid) end;
  if target is null then return false; end if;
  if target = item.space_id then return true; end if;
  if item.kind = 'list_item' and item.data->>'list' not in ('market','house','wishes') then
    return false;
  end if;
  perform set_config('aurevo.moving', item.id::text, true);
  update items set space_id = target,
                   data = case when kind = 'task' then data - 'assignee' - 'rotation' else data end,
                   visibility = (case when p_to = 'personal' then 'private' else 'shared' end)::visibility
   where id = item.id;
  perform set_config('aurevo.moving', '', true);
  return true;
end $$;

-- ---------- Quem sai ----------
-- Contas e metas do espaço passam para quem fica: o que é compartilhado continua com alguém.
create function hand_over_shared() returns trigger
language plpgsql security definer set search_path = public as $$
declare heir uuid;
begin
  select user_id into heir from space_members
   where space_id = old.space_id and left_at is null and user_id is not null and user_id <> old.user_id
   order by (role = 'owner') desc, (role = 'guardian') desc, joined_at limit 1;
  if heir is null then return null; end if;
  update items set data = jsonb_set(data, '{payer}', to_jsonb(heir::text))
   where space_id = old.space_id and kind = 'bill' and done_at is null and data->>'payer' = old.user_id::text;
  update goals set owner_id = heir where space_id = old.space_id and owner_id = old.user_id;
  delete from goal_plans p using goals g
   where g.id = p.goal_id and g.space_id = old.space_id and p.user_id = old.user_id;
  return null;
end $$;
create trigger members_hand_over after update on space_members
  for each row when (old.user_id is not null and old.left_at is null and new.left_at is not null)
  execute function hand_over_shared();

create or replace function delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); sp uuid;
begin
  perform set_config('aurevo.erasing', 'on', true);

  -- Sai dos espaços compartilhados: quem fica assume; espaço sem nenhum adulto é apagado.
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
  delete from goals where owner_id = uid;                   -- as compartilhadas já mudaram de mãos
  delete from accounts where owner_id = uid;
  delete from inbox where user_id = uid;

  -- O que foi compartilhado fica no espaço, sem autor.
  update items i set owner_id = null
   where i.owner_id = uid and i.visibility = 'shared' and i.deleted_at is null
     and i.kind in ('task','list_item','kid_mission','bill','habit')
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

-- ---------- Privilégios ----------
revoke all on function average_income, shares_enabled, couple_share_bp, stamp_couple_share,
  check_settlement_account, require_settlement, check_bill_payer, hand_over_shared
  from public, anon, authenticated;
revoke all on function set_couple_split, couple_split_info, couple_expenses, couple_settlement_list,
  record_settlement_payment, undo_settlement, couple_summaries, remove_couple_member, share_bill,
  share_goal, shared_goals from public, anon;
grant execute on function set_couple_split, couple_split_info, couple_expenses, couple_settlement_list,
  record_settlement_payment, undo_settlement, couple_summaries, remove_couple_member, share_bill,
  share_goal, shared_goals to authenticated;
