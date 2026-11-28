-- Aurevo: cartão com fatura e parcelas, edição de lançamentos, categorias, orçamentos,
-- metas, alertas e fechamento do mês.

-- ---------- Cartões ----------
alter table accounts
  -- Até 28 para existir em todos os meses.
  add column closing_day smallint check (closing_day between 1 and 28),
  add column due_day smallint check (due_day between 1 and 31),
  add column limit_cents bigint check (limit_cents between 1 and 100000000000),
  add constraint card_fields_only_on_cards check (
    kind = 'credit_card' or (closing_day is null and due_day is null and limit_cents is null));
grant update (name, closing_day, due_day, limit_cents) on accounts to authenticated;

-- ---------- Parcelas ----------
alter table transactions
  add column installment_group uuid,
  add column installment_no smallint,
  add column installment_count smallint,
  add constraint installment_is_complete check (
    (installment_group is null and installment_no is null and installment_count is null)
    or (installment_group is not null and kind = 'expense' and split is null
        and installment_no between 1 and installment_count
        and installment_count between 2 and 48));
create index on transactions (installment_group) where installment_group is not null;
create index on transactions (owner_id, occurred_on);

-- RN-055: N parcelas, uma por mês. O resto da divisão fica na primeira.
create function add_installments(
  p_op uuid, p_card uuid, p_amount bigint, p_count int, p_day date,
  p_category text, p_description text default null, p_couple boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  grp uuid;
  couple uuid;
  first_month date := date_trunc('month', p_day)::date;
  anchor int := extract(day from p_day)::int;
  part bigint;
  due date;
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

  grp := gen_random_uuid();
  part := p_amount / p_count;
  for i in 1..p_count loop
    -- Compra nos dias 29 a 31: as seguintes vão para o dia 1 do mês depois, que sempre cai
    -- numa fatura nova (o fechamento é no máximo dia 28).
    due := case
      when i = 1 then p_day
      when anchor <= 28 then (first_month + make_interval(months => i - 1))::date + (anchor - 1)
      else (first_month + make_interval(months => i))::date
    end;
    insert into transactions (space_id, owner_id, account_id, kind, amount_cents, occurred_on,
                              category, description, client_op_id, installment_group,
                              installment_no, installment_count, couple_space_id)
    values (personal_space_of(uid), uid, p_card, 'expense',
            -(part + case when i = 1 then p_amount % p_count else 0 end), due,
            left(trim(p_category), 40), left(nullif(trim(p_description), ''), 200),
            case when i = 1 then p_op end, grp, i, p_count, couple);
  end loop;
  return grp;
end $$;

-- Desfazer qualquer parcela desfaz a compra inteira.
create or replace function delete_transaction(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); t transactions%rowtype;
begin
  select * into t from transactions where id = p_id and owner_id = uid for update;
  if not found then raise exception 'transaction_not_found'; end if;
  if t.deleted_at is not null then return; end if;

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
       and n.title = p.title and n.data = p.data
       and not exists (select 1 from transactions x where x.bill_id = n.id)
       and not exists (select 1 from items m where m.previous_bill_id = n.id);
  end if;
  if t.receivable_id is not null then
    update receivables set settled_at = null where id = t.receivable_id;
  end if;
end $$;

-- A compra parcelada entra ou sai do acerto do casal inteira.
create or replace function set_couple_expense(p_transaction uuid, p_couple boolean)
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
  update transactions set couple_space_id = sp
   where owner_id = uid and deleted_at is null
     and (id = t.id or installment_group = t.installment_group);
end $$;

-- Cada parcela só entra no acerto quando chega a data dela.
create or replace function pair_expenses(p_space uuid, p_user uuid, p_partner uuid, p_since timestamptz)
returns setof transactions language sql stable security definer set search_path = public as $$
  select * from transactions
   where couple_space_id = p_space and deleted_at is null
     and owner_id in (p_user, p_partner) and created_at >= p_since
     and occurred_on <= (now() at time zone 'America/Sao_Paulo')::date;
$$;

-- ---------- Edição ----------
-- Receita e despesa podem ser corrigidas. Numa parcela, só categoria e descrição (da compra toda).
-- Nulo em conta, valor ou data mantém o que está.
create function edit_transaction(
  p_id uuid, p_account uuid, p_amount bigint, p_day date, p_category text, p_description text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); t transactions%rowtype; amount bigint; day date;
begin
  select * into t from transactions
   where id = p_id and owner_id = uid and deleted_at is null for update;
  if not found then raise exception 'transaction_not_found'; end if;
  if t.kind not in ('income','expense') then raise exception 'not_editable'; end if;
  if nullif(trim(p_category), '') is null then raise exception 'category_required'; end if;

  if t.installment_group is not null then
    if p_account is not null or p_amount is not null or p_day is not null then
      raise exception 'not_editable';
    end if;
    update transactions
       set category = left(trim(p_category), 40),
           description = left(nullif(trim(p_description), ''), 200)
     where installment_group = t.installment_group and owner_id = uid and deleted_at is null;
    return;
  end if;

  amount := coalesce(p_amount, abs(t.amount_cents));
  day := coalesce(p_day, t.occurred_on);
  perform require_valid_entry(amount, day);
  if p_account is not null then perform require_own_account(p_account, uid); end if;
  if t.split is not null and amount < (t.split->>'other_cents')::bigint then
    raise exception 'invalid_split';
  end if;
  update transactions
     set account_id = coalesce(p_account, account_id),
         amount_cents = case when t.kind = 'expense' then -amount else amount end,
         occurred_on = day,
         category = left(trim(p_category), 40),
         description = left(nullif(trim(p_description), ''), 200)
   where id = t.id;
end $$;

-- ---------- Categorias (RN-052) ----------
-- As padrão vivem no app. Aqui ficam as criadas pela pessoa e as padrão que ela escondeu.
create table categories (
  owner_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('expense','income')),
  name text not null check (name = trim(name) and length(name) between 1 and 40),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (owner_id, kind, name)
);

create table budgets (                 -- quanto a pessoa espera gastar por mês em cada categoria
  owner_id uuid not null references profiles(id) on delete cascade,
  category text not null check (length(category) between 1 and 40),
  monthly_cents bigint not null check (monthly_cents between 1 and 100000000000),
  primary key (owner_id, category)
);

create function rename_category(p_kind text, p_old text, p_new text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); old_name text := trim(p_old); new_name text := trim(p_new);
begin
  if p_kind is null or p_kind not in ('expense','income') then raise exception 'invalid_kind'; end if;
  if new_name is null or length(new_name) not between 1 and 40 or old_name is null then
    raise exception 'category_required';
  end if;
  if old_name = 'Outros' then raise exception 'protected_category'; end if;
  if old_name = new_name then return; end if;

  update transactions set category = new_name
   where owner_id = uid and category = old_name and kind::text = p_kind;
  if p_kind = 'expense' then
    update items set data = jsonb_set(data, '{category}', to_jsonb(new_name))
     where owner_id = uid and kind = 'bill' and data->>'category' = old_name;
    -- Se as duas tinham orçamento, os valores se somam.
    insert into budgets (owner_id, category, monthly_cents)
    select uid, new_name, monthly_cents from budgets where owner_id = uid and category = old_name
    on conflict (owner_id, category) do update
      set monthly_cents = least(budgets.monthly_cents + excluded.monthly_cents, 100000000000);
    delete from budgets where owner_id = uid and category = old_name;
  end if;
  insert into categories (owner_id, kind, name, hidden) values (uid, p_kind, old_name, true)
  on conflict (owner_id, kind, name) do update set hidden = true;
  insert into categories (owner_id, kind, name, hidden) values (uid, p_kind, new_name, false)
  on conflict (owner_id, kind, name) do update set hidden = false;
end $$;

-- ---------- Metas (RN-074 e RN-075) ----------
create table goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  target_cents bigint not null check (target_cents between 1 and 100000000000),
  initial_cents bigint not null default 0 check (initial_cents between 0 and 100000000000),
  monthly_cents bigint not null default 0 check (monthly_cents between 0 and 100000000000),
  deadline date,
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index on goals (owner_id);

-- Um aporte é uma transferência de verdade para uma poupança. Desfazer a transferência
-- desfaz o aporte.
create table goal_contributions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null,
  owner_id uuid not null references profiles(id) on delete cascade,
  transfer_id uuid not null unique,
  amount_cents bigint not null check (amount_cents > 0),
  created_at timestamptz not null default now(),
  foreign key (goal_id, owner_id) references goals (id, owner_id) on delete cascade
);
create index on goal_contributions (goal_id);

create view goal_progress with (security_invoker = true) as
select g.id, g.owner_id, g.name, g.target_cents, g.monthly_cents, g.deadline, g.created_at,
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

create function contribute_goal(
  p_op uuid, p_goal uuid, p_from uuid, p_to uuid, p_amount bigint, p_day date)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); pair uuid;
begin
  perform 1 from goals where id = p_goal and owner_id = uid for update;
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

-- ---------- Alertas e fechamento ----------
alter table money_settings add column muted_alerts text[] not null default '{}';

create table month_closings (          -- RN-077
  owner_id uuid not null references profiles(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  closed_at timestamptz not null default now(),
  summary jsonb not null,
  note text check (length(note) <= 500),
  primary key (owner_id, month)
);

-- ---------- Privilégios e RLS ----------
revoke all on categories, budgets, goals, goal_contributions, goal_progress, month_closings
  from anon, authenticated;
grant select, insert, update, delete on categories, budgets, goals, month_closings to authenticated;
grant select on goal_contributions, goal_progress to authenticated;

alter table categories         enable row level security;
alter table budgets            enable row level security;
alter table goals              enable row level security;
alter table goal_contributions enable row level security;
alter table month_closings     enable row level security;
create policy categories_owner on categories for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy budgets_owner on budgets for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy goals_owner on goals for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy contributions_read on goal_contributions for select using (owner_id = auth.uid());
create policy closings_owner on month_closings for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

revoke all on function add_installments, edit_transaction, rename_category, contribute_goal
  from public, anon;
grant execute on function add_installments, edit_transaction, rename_category, contribute_goal
  to authenticated;

-- ---------- Exportação (RN-004) ----------
-- Os acertos não são lidos direto da tabela; cada pessoa leva os que a envolvem.
create function my_settlements() returns setof couple_settlements
language sql stable security definer set search_path = public as $$
  select * from couple_settlements where from_user = auth.uid() or to_user = auth.uid()
   order by created_at;
$$;
revoke all on function my_settlements from public, anon;
grant execute on function my_settlements to authenticated;
