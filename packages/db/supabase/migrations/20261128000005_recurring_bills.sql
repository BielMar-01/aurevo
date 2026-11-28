-- Aurevo: contas a pagar que se repetem todo mês.
-- Pagar uma conta mensal cria a do mês seguinte; desfazer o pagamento remove a que foi criada.

alter table items add column previous_bill_id uuid references items(id) on delete set null;
-- Cada conta gera no máximo uma seguinte. Por dono, para ninguém ocupar a vaga de outra pessoa.
create unique index on items (owner_id, previous_bill_id)
  where previous_bill_id is not null and deleted_at is null;

alter table items add constraint bill_repeat_is_valid check (
  kind <> 'bill' or not coalesce(data ? 'repeat', false) or coalesce(
    data->>'repeat' = 'monthly'
    and jsonb_typeof(data->'repeat_day') = 'number'
    and (data->>'repeat_day')::numeric between 1 and 31
    and (data->>'repeat_day')::numeric % 1 = 0, false));

-- Mesmo dia no mês seguinte, limitado ao último dia do mês. A mesma regra está em
-- packages/core/src/recurrence.ts.
create function next_monthly_due(p_due timestamptz, p_day int) returns timestamptz
language sql stable set search_path = public as $$
  select ((first_day + least(p_day,
            extract(day from first_day + interval '1 month' - interval '1 day')::int) - 1)
          + time '12:00') at time zone 'America/Sao_Paulo'
    from (select (date_trunc('month', p_due at time zone 'America/Sao_Paulo')
                  + interval '1 month')::date as first_day) m;
$$;
revoke all on function next_monthly_due from public, anon, authenticated;

create or replace function pay_bill(p_bill uuid, p_account uuid, p_day date)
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

  -- Uma seguinte já excluída conta como existente: a pessoa encerrou a repetição.
  if bill.data->>'repeat' = 'monthly' and not exists (
       select 1 from items where owner_id = uid and previous_bill_id = bill.id) then
    insert into items (space_id, owner_id, kind, visibility, title, due_at, data, previous_bill_id)
    values (bill.space_id, uid, 'bill', bill.visibility, bill.title,
            next_monthly_due(bill.due_at, (bill.data->>'repeat_day')::int), bill.data, bill.id);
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
