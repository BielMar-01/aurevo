-- Aurevo: o que faltava no Dinheiro. Fatura (pagamento parcial com encargos, antecipação,
-- estorno, cartão adicional, fechamento até o dia 31), contas e receitas que se repetem,
-- edição com histórico, retirada de meta e arquivamento de conta.

-- ---------- Contas: arquivo, cartão adicional e fechamento ----------
alter table accounts
  add column archived_at timestamptz,
  add column parent_id uuid,
  add foreign key (parent_id, owner_id) references accounts (id, owner_id),
  drop constraint accounts_closing_day_check,
  -- Nos meses curtos, vale o último dia.
  add constraint accounts_closing_day_check check (closing_day between 1 and 31),
  add constraint additional_card_has_no_own_invoice check (
    parent_id is null or (kind = 'credit_card' and parent_id <> id
      and closing_day is null and due_day is null and limit_cents is null));
create index on accounts (parent_id) where parent_id is not null;

-- O cartão adicional entra na fatura de um cartão principal da mesma pessoa.
create function check_additional_card() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.parent_id is not null and not exists (
       select 1 from accounts where id = new.parent_id and owner_id = new.owner_id
          and kind = 'credit_card' and parent_id is null and archived_at is null) then
    raise exception 'invalid_main_card';
  end if;
  return new;
end $$;
create trigger accounts_additional before insert or update of parent_id on accounts
  for each row execute function check_additional_card();

-- Conta arquivada não recebe lançamentos novos.
create or replace function require_own_account(p_account uuid, p_user uuid) returns account_kind
language plpgsql stable set search_path = public as $$
declare k account_kind;
begin
  select kind into k from accounts
   where id = p_account and owner_id = p_user and archived_at is null;
  if not found then raise exception 'account_not_found'; end if;
  return k;
end $$;

create function set_account_archived(p_account uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  perform 1 from accounts where id = p_account and owner_id = uid for update;
  if not found or p_archived is null then raise exception 'account_not_found'; end if;
  if p_archived then
    if (select a.opening_balance_cents + coalesce(sum(t.amount_cents), 0)
          from accounts a left join transactions t on t.account_id = a.id and t.deleted_at is null
         where a.id = p_account group by a.id) <> 0 then
      raise exception 'account_not_empty';
    end if;
    if exists (select 1 from accounts where parent_id = p_account and archived_at is null) then
      raise exception 'has_additional_cards';
    end if;
  end if;
  update accounts set archived_at = case when p_archived then now() end where id = p_account;
end $$;

drop view account_balances;
create view account_balances with (security_invoker = true) as
select a.id, a.owner_id, a.name, a.kind, a.created_at, a.archived_at, a.parent_id,
       (a.opening_balance_cents
         + coalesce(sum(t.amount_cents) filter (where t.deleted_at is null), 0))::bigint
         as balance_cents
  from accounts a left join transactions t on t.account_id = a.id
 group by a.id;
revoke all on account_balances from anon, authenticated;
grant select on account_balances to authenticated;

-- ---------- Parcelas com fechamento em qualquer dia ----------
-- O fechamento de um mês, limitado ao último dia dele.
create function closing_in(p_month date, p_closing int) returns date
language sql immutable set search_path = public as $$
  select p_month + least(p_closing,
           extract(day from p_month + interval '1 month' - interval '1 day')::int) - 1;
$$;

-- Mês (primeiro dia) da fatura em que uma data cai.
create function invoice_month(p_day date, p_closing int) returns date
language sql immutable set search_path = public as $$
  select case when p_day <= closing_in(date_trunc('month', p_day)::date, p_closing)
              then date_trunc('month', p_day)::date
              else (date_trunc('month', p_day) + interval '1 month')::date end;
$$;

-- A data da parcela p_no: o mesmo dia nos meses seguintes. Quando, num mês curto, isso a
-- colocaria na fatura errada, ela vai para o primeiro dia da fatura certa.
create function installment_day(p_day date, p_no int, p_closing int) returns date
language plpgsql immutable set search_path = public as $$
declare
  month_start date := (date_trunc('month', p_day) + make_interval(months => p_no - 1))::date;
  candidate date := closing_in(month_start, extract(day from p_day)::int);
  target date;
begin
  if p_no = 1 then return p_day; end if;
  if p_closing is null then return candidate; end if;
  target := (invoice_month(p_day, p_closing) + make_interval(months => p_no - 1))::date;
  if invoice_month(candidate, p_closing) = target then return candidate; end if;
  return closing_in((target - interval '1 month')::date, p_closing) + 1;
end $$;

create or replace function add_installments(
  p_op uuid, p_card uuid, p_amount bigint, p_count int, p_day date,
  p_category text, p_description text default null, p_couple boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  grp uuid;
  couple uuid;
  closing int;
  part bigint;
begin
  if p_op is null then raise exception 'operation_required'; end if;
  select installment_group into grp from transactions where client_op_id = p_op and owner_id = uid;
  if found then return grp; end if;
  perform require_valid_entry(p_amount, p_day);
  if require_own_account(p_card, uid) <> 'credit_card' then raise exception 'card_required'; end if;
  if p_count is null or p_count < 2 or p_count > 24 or p_amount < p_count then
    raise exception 'invalid_installments';
  end if;
  if nullif(trim(p_category), '') is null then raise exception 'category_required'; end if;
  if p_couple then
    couple := couple_of(uid);
    if couple is null or partner_in(couple, uid) is null then raise exception 'no_partner'; end if;
  end if;
  select coalesce(m.closing_day, a.closing_day) into closing
    from accounts a left join accounts m on m.id = a.parent_id where a.id = p_card;

  grp := gen_random_uuid();
  part := p_amount / p_count;
  for i in 1..p_count loop
    insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                              category, description, client_op_id, installment_group,
                              installment_no, installment_count, couple_space_id)
    values (personal_space_of(uid), uid, p_card, 'expense',
            -(part + case when i = 1 then p_amount % p_count else 0 end),
            installment_day(p_day, i, closing),
            left(trim(p_category), 40), left(nullif(trim(p_description), ''), 200),
            case when i = 1 then p_op end, grp, i, p_count, couple);
  end loop;
  return grp;
end $$;

-- ---------- Estorno ----------
-- É um valor que volta para a mesma conta. Não é receita: abate o gasto da categoria.
alter table transactions
  add column refund_of uuid references transactions(id) on delete cascade,
  add constraint refund_is_money_back check (refund_of is null or kind = 'reimbursement');
create index on transactions (refund_of) where refund_of is not null;

create function add_refund(p_op uuid, p_transaction uuid, p_amount bigint, p_day date)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); t transactions%rowtype; total bigint; refunded bigint; new_id uuid;
begin
  if p_op is null then raise exception 'operation_required'; end if;
  select id into new_id from transactions where client_op_id = p_op and owner_id = uid;
  if found then return new_id; end if;
  select * into t from transactions
   where id = p_transaction and owner_id = uid and deleted_at is null and kind = 'expense'
     for update;
  if not found then raise exception 'transaction_not_found'; end if;
  -- A parte da outra pessoa já está em outro cálculo.
  if t.split is not null or t.couple_space_id is not null then
    raise exception 'refund_of_shared';
  end if;
  perform require_valid_entry(p_amount, p_day);
  perform require_own_account(t.account_id, uid);
  -- Numa compra parcelada, o limite é o total dela e o estorno fica ligado à 1ª parcela.
  if t.installment_group is not null then
    select * into t from transactions
     where installment_group = t.installment_group and owner_id = uid and installment_no = 1
       for update;
    select sum(-amount_cents) into total from transactions
     where installment_group = t.installment_group and owner_id = uid and deleted_at is null;
  else
    total := -t.amount_cents;
  end if;
  select coalesce(sum(amount_cents), 0) into refunded from transactions
   where refund_of = t.id and deleted_at is null;
  if refunded + p_amount > total then raise exception 'refund_too_large'; end if;

  insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                            category, description, client_op_id, refund_of)
  values (t.space_id, uid, t.account_id, 'reimbursement', p_amount, p_day, t.category,
          left('Estorno: ' || coalesce(t.description, t.category, 'compra'), 200), p_op, t.id)
  returning id into new_id;
  return new_id;
end $$;

-- ---------- Fatura ----------
-- Pagar é uma transferência, de qualquer valor. O que o banco cobrar de juros e encargos
-- entra como gasto no cartão, no mesmo passo.
create function pay_invoice(
  p_op uuid, p_card uuid, p_from uuid, p_amount bigint, p_day date, p_fees bigint default 0)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user();
begin
  if p_op is null then raise exception 'operation_required'; end if;
  if exists (select 1 from transactions where client_op_id = p_op and owner_id = uid) then return; end if;
  if require_own_account(p_card, uid) <> 'credit_card' then raise exception 'card_required'; end if;
  if require_own_account(p_from, uid) = 'credit_card' then raise exception 'invalid_account'; end if;
  perform add_transfer(p_op, p_from, p_card, p_amount, p_day);
  if coalesce(p_fees, 0) < 0 then raise exception 'invalid_amount'; end if;
  if coalesce(p_fees, 0) > 0 then
    perform require_valid_entry(p_fees, p_day);
    insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                              category, description)
    values (personal_space_of(uid), uid, p_card, 'expense', -p_fees, p_day,
            'Juros e tarifas', 'Juros e encargos da fatura');
  end if;
end $$;

-- Antecipar: as últimas parcelas ainda por vir passam para hoje. O desconto, se houver,
-- entra como estorno da compra.
create function anticipate_installments(
  p_op uuid, p_group uuid, p_count int, p_discount bigint default 0)
returns int language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  moved uuid[]; moved_total bigint; first_id uuid;
begin
  if p_op is null then raise exception 'operation_required'; end if;
  perform 1 from transactions where installment_group = p_group and owner_id = uid for update;
  if not found then raise exception 'transaction_not_found'; end if;
  if exists (select 1 from transactions where client_op_id = p_op and owner_id = uid) then return 0; end if;
  select array_agg(id), sum(-amount_cents) into moved, moved_total from (
    select id, amount_cents from transactions
     where installment_group = p_group and owner_id = uid and deleted_at is null
       and occurred_on > today
     order by installment_no desc limit greatest(coalesce(p_count, 0), 0)) future;
  if moved is null or array_length(moved, 1) <> p_count then
    raise exception 'invalid_anticipation';
  end if;
  if coalesce(p_discount, 0) < 0 or coalesce(p_discount, 0) >= moved_total then
    raise exception 'invalid_discount';
  end if;
  update transactions set occurred_on = today where id = any(moved);
  if coalesce(p_discount, 0) > 0 then
    select id into first_id from transactions
     where installment_group = p_group and owner_id = uid and installment_no = 1;
    perform add_refund(p_op, first_id, p_discount, today);
  end if;
  return array_length(moved, 1);
end $$;

-- ---------- Histórico de alterações (RN-056) ----------
create table transaction_history (
  id bigint generated always as identity primary key,
  transaction_id uuid not null references transactions(id) on delete cascade,
  owner_id uuid not null,
  changed_at timestamptz not null default now(),
  before jsonb not null
);
create index on transaction_history (transaction_id);
create index on transaction_history (owner_id);
revoke all on transaction_history from anon, authenticated;
grant select on transaction_history to authenticated;
alter table transaction_history enable row level security;
create policy history_owner on transaction_history for select using (owner_id = auth.uid());

create function keep_transaction_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into transaction_history (transaction_id, owner_id, before)
  values (old.id, old.owner_id, jsonb_build_object(
    'account_id', old.account_id, 'amount_cents', old.amount_cents,
    'occurred_on', old.occurred_on, 'category', old.category, 'description', old.description));
  return null;
end $$;
create trigger transactions_history after update on transactions
  for each row when (
    (old.account_id, old.amount_cents, old.occurred_on, old.category, old.description)
    is distinct from
    (new.account_id, new.amount_cents, new.occurred_on, new.category, new.description))
  execute function keep_transaction_history();

-- ---------- Edição de qualquer lançamento ----------
drop function edit_transaction(uuid, uuid, bigint, date, text, text);
-- Nulo em conta, valor ou data mantém o que está. p_to é o destino de uma transferência.
create function edit_transaction(
  p_id uuid, p_account uuid, p_amount bigint, p_day date, p_category text, p_description text,
  p_to uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user(); t transactions%rowtype;
  amount bigint; day date; source transactions%rowtype; destination transactions%rowtype;
  new_from uuid; new_to uuid; refunded bigint; total bigint;
begin
  select * into t from transactions
   where id = p_id and owner_id = uid and deleted_at is null for update;
  if not found then raise exception 'transaction_not_found'; end if;

  if t.kind = 'transfer' then
    select * into source from transactions
     where transfer_id = t.transfer_id and owner_id = uid and amount_cents < 0 for update;
    select * into destination from transactions
     where transfer_id = t.transfer_id and owner_id = uid and amount_cents > 0 for update;
    amount := coalesce(p_amount, destination.amount_cents);
    day := coalesce(p_day, t.occurred_on);
    new_from := coalesce(p_account, source.account_id);
    new_to := coalesce(p_to, destination.account_id);
    perform require_valid_entry(amount, day);
    if new_from = new_to then raise exception 'same_account'; end if;
    if new_from <> source.account_id then perform require_own_account(new_from, uid); end if;
    if new_to <> destination.account_id then perform require_own_account(new_to, uid); end if;
    -- O aporte (ou a retirada) de meta acompanha o valor, e a poupança continua a mesma ponta.
    if exists (select 1 from goal_contributions where transfer_id = t.transfer_id) then
      if new_from <> source.account_id or new_to <> destination.account_id then
        raise exception 'not_editable';
      end if;
      update goal_contributions set amount_cents = sign(amount_cents) * amount
       where transfer_id = t.transfer_id;
    end if;
    update transactions set account_id = new_from, amount_cents = -amount, occurred_on = day
     where id = source.id;
    update transactions set account_id = new_to, amount_cents = amount, occurred_on = day
     where id = destination.id;
    return;
  end if;

  day := coalesce(p_day, t.occurred_on);
  amount := coalesce(p_amount, abs(t.amount_cents));
  if p_account is not null and p_account <> t.account_id then
    perform require_own_account(p_account, uid);
  end if;

  if t.kind = 'reimbursement' then
    -- Recebimento ou estorno: o valor e a categoria vêm de onde ele nasceu.
    if p_amount is not null and p_amount <> t.amount_cents then raise exception 'not_editable'; end if;
    perform require_valid_entry(amount, day);
    if t.refund_of is not null and p_account is not null and p_account <> t.account_id then
      raise exception 'not_editable';
    end if;
    if t.receivable_id is not null and p_account is not null
       and require_own_account(p_account, uid) = 'credit_card' then
      raise exception 'invalid_account';
    end if;
    update transactions set account_id = coalesce(p_account, account_id), occurred_on = day,
           description = left(nullif(trim(p_description), ''), 200)
     where id = t.id;
    return;
  end if;

  if nullif(trim(p_category), '') is null then raise exception 'category_required'; end if;
  if t.installment_group is not null then
    -- A data e o cartão são da compra; o valor pode ser corrigido parcela a parcela.
    if p_account is not null or p_day is not null then raise exception 'not_editable'; end if;
    if p_amount is not null then
      if p_amount <= 0 then raise exception 'invalid_amount'; end if;
      select sum(-amount_cents) into total from transactions
       where installment_group = t.installment_group and owner_id = uid and deleted_at is null;
      select coalesce(sum(r.amount_cents), 0) into refunded
        from transactions r join transactions o on o.id = r.refund_of
       where o.installment_group = t.installment_group and r.deleted_at is null;
      if total + t.amount_cents + p_amount < refunded then raise exception 'refund_too_large'; end if;
      update transactions set amount_cents = -p_amount where id = t.id;
    end if;
    update transactions
       set category = left(trim(p_category), 40),
           description = left(nullif(trim(p_description), ''), 200)
     where installment_group = t.installment_group and owner_id = uid and deleted_at is null;
  else
    perform require_valid_entry(amount, day);
    if t.split is not null and amount < (t.split->>'other_cents')::bigint then
      raise exception 'invalid_split';
    end if;
    select coalesce(sum(amount_cents), 0) into refunded from transactions
     where refund_of = t.id and deleted_at is null;
    if t.kind = 'expense' and amount < refunded then raise exception 'refund_too_large'; end if;
    if refunded > 0 and p_account is not null and p_account <> t.account_id then
      raise exception 'has_refunds';
    end if;
    update transactions
       set account_id = coalesce(p_account, account_id),
           amount_cents = case when t.kind = 'expense' then -amount else amount end,
           occurred_on = day, category = left(trim(p_category), 40),
           description = left(nullif(trim(p_description), ''), 200)
     where id = t.id;
  end if;
  -- O estorno acompanha a categoria da compra.
  update transactions set category = left(trim(p_category), 40)
   where deleted_at is null and refund_of in (
     select id from transactions where id = t.id
        or (installment_group = t.installment_group and owner_id = uid));
end $$;

-- ---------- Contas e receitas que se repetem ----------
alter table items drop constraint bill_repeat_is_valid;
alter table items add constraint bill_repeat_is_valid check (
  kind <> 'bill' or coalesce(
    (not data ? 'repeat' or (
      data->>'repeat' in ('weekly','monthly','yearly')
      and (data->>'repeat' = 'weekly' or (
        jsonb_typeof(data->'repeat_day') = 'number'
        and (data->>'repeat_day')::numeric between 1 and 31
        and (data->>'repeat_day')::numeric % 1 = 0))
      and (not data ? 'every' or (
        jsonb_typeof(data->'every') = 'number'
        and (data->>'every')::numeric between 1 and 24
        and (data->>'every')::numeric % 1 = 0))
      and (not data ? 'until' or data->>'until' ~ '^\d{4}-\d{2}-\d{2}$')))
    -- income: é dinheiro esperado, não conta a pagar. paused: fora do cálculo por ora.
    and (not data ? 'income' or data->'income' = 'true'::jsonb)
    and (not data ? 'paused' or data->'paused' = 'true'::jsonb), false));

-- A mesma regra está em packages/core/src/recurrence.ts (nextBillDay).
create function next_bill_due(p_due timestamptz, p_data jsonb) returns timestamptz
language plpgsql stable set search_path = public as $$
declare
  every int := coalesce((p_data->>'every')::int, 1);
  next_due timestamptz := p_due;
begin
  if p_data->>'repeat' = 'weekly' then
    next_due := (((p_due at time zone 'America/Sao_Paulo')::date + 7 * every) + time '12:00')
                at time zone 'America/Sao_Paulo';
  else
    for i in 1..(every * case p_data->>'repeat' when 'yearly' then 12 else 1 end) loop
      next_due := next_monthly_due(next_due, (p_data->>'repeat_day')::int);
    end loop;
  end if;
  if p_data ? 'until'
     and (next_due at time zone 'America/Sao_Paulo')::date > (p_data->>'until')::date then
    return null;
  end if;
  return next_due;
end $$;

create or replace function pay_bill(p_bill uuid, p_account uuid, p_day date)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user(); bill items%rowtype; amount bigint; new_id uuid;
  incoming boolean; next_due timestamptz;
begin
  select * into bill from items
   where id = p_bill and owner_id = uid and kind = 'bill' and deleted_at is null for update;
  if not found then raise exception 'bill_not_found'; end if;
  if bill.done_at is not null then return null; end if;
  amount := (bill.data->>'amount_cents')::bigint;
  incoming := bill.data ? 'income';
  perform require_valid_entry(amount, p_day);
  if require_own_account(p_account, uid) = 'credit_card' and incoming then
    raise exception 'invalid_account';
  end if;
  insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                            category, description, bill_id)
  values (personal_space_of(uid), uid, p_account,
          (case when incoming then 'income' else 'expense' end)::tx_kind,
          case when incoming then amount else -amount end, p_day,
          coalesce(bill.data->>'category', 'Outros'), left(bill.title, 200), bill.id)
  returning id into new_id;
  update items set done_at = now() where id = bill.id;

  -- Uma seguinte já excluída conta como existente: a pessoa encerrou a repetição.
  if bill.data ? 'repeat' and not exists (
       select 1 from items where owner_id = uid and previous_bill_id = bill.id) then
    next_due := next_bill_due(bill.due_at, bill.data);
    if next_due is not null then
      insert into items (space_id, owner_id, kind, visibility, title, due_at, data, previous_bill_id)
      values (bill.space_id, uid, 'bill', bill.visibility, bill.title, next_due,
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
  if t.bill_id is not null then
    update items set done_at = null where id = t.bill_id;
    -- Remove a seguinte só se ninguém mexeu nela; senão, as duas continuam valendo.
    delete from items n using items p
     where p.id = t.bill_id and n.previous_bill_id = p.id and n.owner_id = uid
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

-- ---------- Retirada de meta ----------
alter table goal_contributions
  drop constraint goal_contributions_amount_cents_check,
  add constraint goal_contributions_amount_cents_check check (amount_cents <> 0);

-- Tirar de uma meta é transferir da poupança de volta; o que está guardado diminui.
create function withdraw_goal(
  p_op uuid, p_goal uuid, p_from uuid, p_to uuid, p_amount bigint, p_day date)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); pair uuid; saved bigint;
begin
  perform 1 from goals where id = p_goal and owner_id = uid for update;
  if not found then raise exception 'goal_not_found'; end if;
  if exists (select 1 from transactions where client_op_id = p_op and owner_id = uid) then return; end if;
  if require_own_account(p_from, uid) <> 'savings' then raise exception 'savings_required'; end if;
  if require_own_account(p_to, uid) not in ('checking','wallet') then
    raise exception 'invalid_account';
  end if;
  select saved_cents into saved from goal_progress where id = p_goal;
  if p_amount > saved then raise exception 'withdraw_too_large'; end if;
  pair := add_transfer(p_op, p_from, p_to, p_amount, p_day);
  insert into goal_contributions (goal_id, owner_id, transfer_id, amount_cents)
  values (p_goal, uid, pair, -p_amount);
end $$;

-- ---------- Privilégios ----------
grant update (parent_id) on accounts to authenticated;
revoke all on function check_additional_card, closing_in, invoice_month, installment_day,
  keep_transaction_history, next_bill_due from public, anon, authenticated;
revoke all on function set_account_archived, add_refund, pay_invoice, anticipate_installments,
  edit_transaction, withdraw_goal from public, anon;
grant execute on function set_account_archived, add_refund, pay_invoice, anticipate_installments,
  edit_transaction, withdraw_goal to authenticated;
