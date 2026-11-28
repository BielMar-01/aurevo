-- Aurevo: dinheiro essencial. Contas, lançamentos, contas a pagar e quem me deve.
-- Lançamentos só mudam por função: operações com dois registros são gravadas inteiras ou não são.

create type account_kind as enum ('checking','wallet','savings','credit_card');
create type tx_kind      as enum ('income','expense','transfer','reimbursement');

create table accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id),
  name text not null check (length(trim(name)) between 1 and 60),
  kind account_kind not null,
  -- No cartão, o que já está devendo entra como valor negativo.
  opening_balance_cents bigint not null default 0
    check (opening_balance_cents between -100000000000 and 100000000000),
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index on accounts (owner_id);

alter table transactions
  drop column account,
  add column account_id uuid not null,
  add column kind tx_kind not null,
  add column transfer_id uuid,
  add column bill_id uuid references items(id),
  add column receivable_id uuid references receivables(id) on delete set null,
  -- A conta precisa ser de quem lança.
  add foreign key (account_id, owner_id) references accounts (id, owner_id),
  add check (amount_cents <> 0 and amount_cents between -100000000000 and 100000000000),
  add check ((kind = 'expense' and amount_cents < 0)
          or (kind in ('income','reimbursement') and amount_cents > 0)
          or kind = 'transfer'),
  add check ((kind = 'transfer') = (transfer_id is not null));
create index on transactions (account_id);
create index on transactions (transfer_id) where transfer_id is not null;
-- Uma conta tem no máximo um pagamento ativo, e um valor a receber, um recebimento ativo.
create unique index on transactions (bill_id) where bill_id is not null and deleted_at is null;
create unique index on transactions (receivable_id)
  where receivable_id is not null and deleted_at is null;

alter table receivables
  add column source_transaction_id uuid references transactions(id),
  add column client_op_id uuid unique;

-- Conta a pagar sempre tem valor e vencimento.
alter table items add constraint bill_has_amount_and_due check (
  kind <> 'bill' or (
    due_at is not null
    and coalesce(jsonb_typeof(data->'amount_cents') = 'number', false)
    and (data->>'amount_cents')::numeric between 1 and 100000000000
    and (data->>'amount_cents')::numeric % 1 = 0));

create table money_settings (               -- valores do cálculo que a pessoa informa
  user_id uuid primary key references profiles(id) on delete cascade,
  reserved_goals_cents bigint not null default 0
    check (reserved_goals_cents between 0 and 100000000000),
  planned_expenses_cents bigint not null default 0
    check (planned_expenses_cents between 0 and 100000000000),
  safety_margin_cents bigint not null default 0
    check (safety_margin_cents between 0 and 100000000000),
  updated_at timestamptz not null default now()
);

-- Saldo calculado pelas movimentações. security_invoker mantém a RLS de quem consulta.
create view account_balances with (security_invoker = true) as
select a.id, a.owner_id, a.name, a.kind, a.created_at,
       (a.opening_balance_cents
         + coalesce(sum(t.amount_cents) filter (where t.deleted_at is null), 0))::bigint
         as balance_cents
  from accounts a left join transactions t on t.account_id = a.id
 group by a.id;

-- ---------- Privilégios e RLS ----------
revoke all on accounts, money_settings, account_balances from anon, authenticated;
grant select on account_balances to authenticated;
grant select, insert, delete on accounts to authenticated;   -- excluir só sem lançamentos (FK)
grant select, insert, update on money_settings to authenticated;

alter table accounts       enable row level security;
alter table money_settings enable row level security;
create policy accounts_owner on accounts for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy money_settings_owner on money_settings for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy tx_insert on transactions;
drop policy tx_update on transactions;
revoke insert, update on transactions from authenticated;

drop policy recv_owner on receivables;
revoke all on receivables from authenticated;
grant select, delete, insert (owner_id, debtor_name, amount_cents, reason, client_op_id)
  on receivables to authenticated;
create policy recv_read on receivables for select using (owner_id = auth.uid());
create policy recv_insert on receivables for insert with check (owner_id = auth.uid());
-- Só apaga o que foi anotado à mão e ainda está em aberto.
create policy recv_delete on receivables for delete using (
  owner_id = auth.uid() and settled_at is null and source_transaction_id is null);

-- ---------- Funções auxiliares (internas) ----------
create function require_user() returns uuid
language plpgsql stable set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return auth.uid();
end $$;

create function require_own_account(p_account uuid, p_user uuid) returns account_kind
language plpgsql stable set search_path = public as $$
declare k account_kind;
begin
  select kind into k from accounts where id = p_account and owner_id = p_user;
  if not found then raise exception 'account_not_found'; end if;
  return k;
end $$;

create function require_valid_entry(p_amount bigint, p_day date) returns void
language plpgsql stable set search_path = public as $$
begin
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount'; end if;
  if p_day is null or p_day > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'invalid_date';
  end if;
end $$;

create function personal_space_of(p_user uuid) returns uuid
language sql stable set search_path = public as $$
  select id from spaces where owner_id = p_user and kind = 'personal';
$$;

-- ---------- Operações ----------
-- Receita ou despesa. Numa despesa dividida, a parte do outro vira valor a receber (RN-070).
-- O valor inteiro sai da conta, porque foi pago; a parte do outro volta ao ser recebida (RN-067).
create function add_entry(
  p_op uuid, p_account uuid, p_kind tx_kind, p_amount bigint, p_day date,
  p_category text, p_description text default null,
  p_debtor text default null, p_other bigint default 0)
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
  return new_id;
end $$;

-- Transferência: duas pontas ligadas; não é receita nem despesa. Pagar fatura é isto (RN-057).
create function add_transfer(p_op uuid, p_from uuid, p_to uuid, p_amount bigint, p_day date)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); pair uuid;
begin
  if p_op is null then raise exception 'operation_required'; end if;
  select transfer_id into pair from transactions where client_op_id = p_op and owner_id = uid;
  if found then return pair; end if;
  perform require_valid_entry(p_amount, p_day);
  if p_from = p_to then raise exception 'same_account'; end if;
  perform require_own_account(p_from, uid);
  perform require_own_account(p_to, uid);
  pair := gen_random_uuid();
  insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                            transfer_id, client_op_id)
  values (personal_space_of(uid), uid, p_from, 'transfer', -p_amount, p_day, pair, p_op),
         (personal_space_of(uid), uid, p_to,   'transfer',  p_amount, p_day, pair, null);
  return pair;
end $$;

-- Pagar conta: marca como paga e registra a saída. Pagar de novo não faz nada.
create function pay_bill(p_bill uuid, p_account uuid, p_day date)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); bill items%rowtype; amount bigint; new_id uuid;
begin
  select * into bill from items
   where id = p_bill and owner_id = uid and kind = 'bill' and deleted_at is null for update;
  if not found then raise exception 'bill_not_found'; end if;
  if bill.done_at is not null then return null; end if;
  amount := (bill.data->>'amount_cents')::bigint;
  perform require_valid_entry(amount, p_day);
  perform require_own_account(p_account, uid);
  insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                            category, description, bill_id)
  values (personal_space_of(uid), uid, p_account, 'expense', -amount, p_day,
          coalesce(bill.data->>'category', 'Outros'), left(bill.title, 200), bill.id)
  returning id into new_id;
  update items set done_at = now() where id = bill.id;
  return new_id;
end $$;

-- "Recebi": o valor entra na conta escolhida e o recebível é baixado (RN-071).
create function settle_receivable(p_receivable uuid, p_account uuid, p_day date)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); r receivables%rowtype; new_id uuid;
begin
  select * into r from receivables where id = p_receivable and owner_id = uid for update;
  if not found then raise exception 'receivable_not_found'; end if;
  if r.settled_at is not null then return null; end if;
  perform require_valid_entry(r.amount_cents, p_day);
  if require_own_account(p_account, uid) = 'credit_card' then
    raise exception 'invalid_account';
  end if;
  insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                            description, receivable_id)
  values (personal_space_of(uid), uid, p_account, 'reimbursement', r.amount_cents, p_day,
          left('Recebido de ' || r.debtor_name, 200), r.id)
  returning id into new_id;
  update receivables set settled_at = now() where id = r.id;
  return new_id;
end $$;

-- Desfazer (RN-056): exclusão lógica, levando junto o que foi criado com o lançamento.
create function delete_transaction(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); t transactions%rowtype;
begin
  select * into t from transactions where id = p_id and owner_id = uid for update;
  if not found then raise exception 'transaction_not_found'; end if;
  if t.deleted_at is not null then return; end if;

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
  end if;
  if t.receivable_id is not null then
    update receivables set settled_at = null where id = t.receivable_id;
  end if;
end $$;

revoke all on function require_user, require_own_account, require_valid_entry, personal_space_of
  from public, anon, authenticated;
revoke all on function add_entry, add_transfer, pay_bill, settle_receivable, delete_transaction
  from public, anon;
grant execute on function add_entry, add_transfer, pay_bill, settle_receivable, delete_transaction
  to authenticated;
