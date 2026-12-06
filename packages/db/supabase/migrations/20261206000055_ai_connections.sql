-- Aurevo: conexões com IA e API (RN-185). A pessoa cria um token pessoal, escolhe o que ele pode fazer
-- (ler, escrever, ver o dinheiro) e entrega à ferramenta de IA dela. O banco guarda só o hash do token.
-- As funções abaixo são chamadas pelo servidor sem sessão: cada uma confere o token, o alcance e o limite
-- de uso antes de fazer qualquer coisa, e só alcança o que é da própria pessoa dona do token.

create table api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  scopes text[] not null check (scopes <@ array['read','write','money'] and cardinality(scopes) >= 1),
  expires_at timestamptz,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on api_tokens (user_id);

create function api_token_limit() returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from api_tokens where user_id = new.user_id and revoked_at is null) >= 10 then
    raise exception 'limite de conexões' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger api_tokens_limit before insert on api_tokens for each row execute function api_token_limit();

revoke all on api_tokens from anon, authenticated;
grant select, delete, insert (user_id, name, token_hash, scopes, expires_at), update (revoked_at) on api_tokens to authenticated;
alter table api_tokens enable row level security;
create policy api_tokens_own on api_tokens for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table api_calls (
  token_id uuid not null references api_tokens(id) on delete cascade,
  minute timestamptz not null,
  n int not null default 0,
  primary key (token_id, minute)
);
revoke all on api_calls from anon, authenticated;
alter table api_calls enable row level security;

-- Confere o token e devolve a pessoa. write inclui read. Limite: 120 chamadas por minuto por token.
create function ai_auth(p_hash text, p_need text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t api_tokens; calls int; minute timestamptz := date_trunc('minute', now());
begin
  select * into t from api_tokens
   where token_hash = p_hash and revoked_at is null and (expires_at is null or expires_at > now());
  if not found then raise exception 'invalid_token'; end if;
  if not (p_need = any(t.scopes) or (p_need = 'read' and 'write' = any(t.scopes))) then
    raise exception 'missing_scope';
  end if;
  insert into api_calls (token_id, minute, n) values (t.id, minute, 1)
  on conflict (token_id, minute) do update set n = api_calls.n + 1
  returning n into calls;
  if calls > 120 then raise exception 'rate_limited'; end if;
  if random() < 0.02 then delete from api_calls where minute < now() - interval '1 hour'; end if;
  if t.last_used_at is null or t.last_used_at < now() - interval '1 minute' then
    update api_tokens set last_used_at = now() where id = t.id;
  end if;
  return t.user_id;
end $$;
revoke all on function ai_auth(text, text) from public, anon, authenticated;

create function ai_today_sp() returns date language sql stable as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

-- O que a pessoa enxerga como seu: o espaço pessoal e os compartilhados de que participa.
create function ai_my_spaces(p_user uuid) returns setof uuid language sql stable security definer set search_path = public as $$
  select id from spaces where kind = 'personal' and owner_id = p_user
  union
  select m.space_id from space_members m join spaces s on s.id = m.space_id
   where m.user_id = p_user and m.left_at is null and s.kind in ('couple', 'family')
$$;
revoke all on function ai_my_spaces(uuid) from public, anon, authenticated;

-- ---------- Leitura ----------
create function ai_ping(p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'read');
begin
  return jsonb_build_object('ok', true, 'name', (select display_name from profiles where id = uid),
                            'today', ai_today_sp());
end $$;

create function ai_tasks(p_hash text, p_status text default 'open', p_area text default null, p_limit int default 50)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'read'); lim int := least(greatest(coalesce(p_limit, 50), 1), 200);
begin
  if p_status not in ('open', 'done', 'all') then raise exception 'invalid_status'; end if;
  return coalesce((
    select jsonb_agg(r) from (
      select jsonb_build_object(
        'id', i.id, 'title', i.title,
        'due', case when i.due_at is null then null else (i.due_at at time zone 'America/Sao_Paulo')::date end,
        'time', i.data->>'time', 'done', i.done_at is not null,
        'area', case when i.data->>'area' = 'work' then 'work' else 'personal' end,
        'parent_id', i.parent_task_id, 'repeats', i.data ? 'repeat',
        'shared', i.visibility = 'shared') as r
      from items i
      where i.kind = 'task' and i.deleted_at is null and i.space_id in (select ai_my_spaces(uid))
        and (i.visibility <> 'private' or i.owner_id = uid)
        and (p_status = 'all' or (p_status = 'open' and i.done_at is null) or (p_status = 'done' and i.done_at is not null))
        and (p_area is null or (p_area = 'work' and i.data->>'area' = 'work') or (p_area = 'personal' and coalesce(i.data->>'area', '') <> 'work'))
      order by i.done_at is not null, i.due_at nulls last, i.created_at
      limit lim) x), '[]');
end $$;

create function ai_habits(p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'read'); today date := ai_today_sp();
begin
  return coalesce((
    select jsonb_agg(r) from (
      select jsonb_build_object(
        'id', i.id, 'title', i.title,
        'area', case when i.data->>'area' = 'work' then 'work' else 'personal' end,
        'weekdays', i.data->'weekdays', 'times_per_week', i.data->'times_per_week',
        'goal', case when i.data ? 'tracker' then i.data->'tracker' else null end,
        'paused', habit_paused(i.data, today),
        'checked_today', exists (select 1 from habit_checks c where c.item_id = i.id and c.user_id = uid and c.day = today),
        'days_marked_last_7', (select count(*) from habit_checks c where c.item_id = i.id and c.user_id = uid and c.day > today - 7)) as r
      from items i
      where i.kind = 'habit' and i.deleted_at is null and i.space_id in (select ai_my_spaces(uid))
        and (i.visibility <> 'private' or i.owner_id = uid)
      order by i.created_at limit 100) x), '[]');
end $$;

create function ai_today(p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'read'); today date := ai_today_sp(); dow int := extract(dow from ai_today_sp());
begin
  return jsonb_build_object(
    'today', today,
    'tasks_due', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'due', (i.due_at at time zone 'America/Sao_Paulo')::date,
                                          'time', i.data->>'time', 'overdue', (i.due_at at time zone 'America/Sao_Paulo')::date < today,
                                          'area', case when i.data->>'area' = 'work' then 'work' else 'personal' end)
                       order by i.due_at)
      from items i
      where i.kind = 'task' and i.deleted_at is null and i.done_at is null and i.due_at is not null
        and (i.due_at at time zone 'America/Sao_Paulo')::date <= today
        and i.space_id in (select ai_my_spaces(uid)) and (i.visibility <> 'private' or i.owner_id = uid)
        and (i.parent_task_id is null or true)), '[]'),
    'tasks_done_today', (select count(*) from items i where i.kind = 'task' and i.owner_id = uid and (i.done_at at time zone 'America/Sao_Paulo')::date = today),
    'habits_today', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title,
        'done', exists (select 1 from habit_checks c where c.item_id = i.id and c.user_id = uid and c.day = today)))
      from items i
      where i.kind = 'habit' and i.deleted_at is null and not (i.data ? 'tracker') and not habit_paused(i.data, today)
        and i.space_id in (select ai_my_spaces(uid)) and (i.visibility <> 'private' or i.owner_id = uid)
        and (not (i.data ? 'weekdays') or (i.data->'weekdays') @> to_jsonb(dow))), '[]'));
end $$;

create function ai_list_items(p_hash text, p_list text default 'market', p_include_done boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'read');
begin
  if p_list not in ('market', 'house', 'wishes') then raise exception 'invalid_list'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'quantity', i.data->>'quantity', 'done', i.done_at is not null)
                     order by i.done_at is not null, i.created_at)
    from items i
    where i.kind = 'list_item' and i.deleted_at is null and i.data->>'list' = p_list
      and i.space_id in (select ai_my_spaces(uid)) and (i.visibility <> 'private' or i.owner_id = uid)
      and (p_include_done or i.done_at is null)), '[]');
end $$;

-- Dinheiro: só leitura e só com o alcance "money". Saldos, contas a vencer e os últimos lançamentos.
create function ai_money(p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'money'); today date := ai_today_sp();
begin
  return jsonb_build_object(
    'today', today,
    'accounts', coalesce((
      select jsonb_agg(jsonb_build_object('name', a.name, 'kind', a.kind, 'balance_cents', a.opening_balance_cents + coalesce(t.s, 0)) order by a.created_at)
      from accounts a
      left join (select account_id, sum(amount_cents) s from transactions where deleted_at is null group by 1) t on t.account_id = a.id
      where a.owner_id = uid and a.archived_at is null), '[]'),
    'bills_next_14_days', coalesce((
      select jsonb_agg(jsonb_build_object('title', i.title, 'amount_cents', (i.data->>'amount_cents')::bigint,
                                          'due', (i.due_at at time zone 'America/Sao_Paulo')::date,
                                          'income', coalesce((i.data->>'income')::boolean, false)) order by i.due_at)
      from items i
      where i.kind = 'bill' and i.owner_id = uid and i.deleted_at is null and i.done_at is null and coalesce(i.data->>'paused', '') <> 'true'
        and (i.due_at at time zone 'America/Sao_Paulo')::date <= today + 14), '[]'),
    'recent_transactions', coalesce((
      select jsonb_agg(jsonb_build_object('day', x.occurred_on, 'amount_cents', x.amount_cents, 'description', x.description,
                                          'category', x.category, 'account', x.account_name))
      from (select t.occurred_on, t.amount_cents, t.description, t.category, a.name as account_name
              from transactions t join accounts a on a.id = t.account_id
             where t.owner_id = uid and t.deleted_at is null and t.occurred_on <= today
             order by t.occurred_on desc, t.created_at desc limit 15) x), '[]'));
end $$;

-- ---------- Escrita (alcance "write"): tudo no espaço pessoal, "Só você" ----------
create function ai_create_task(p_hash text, p_title text, p_due date default null, p_time text default null,
                               p_area text default null, p_parent uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := ai_auth(p_hash, 'write'); title text := btrim(coalesce(p_title, '')); home uuid; parent items%rowtype;
  new_id uuid := gen_random_uuid(); due timestamptz; data jsonb;
begin
  if length(title) not between 1 and 200 then raise exception 'invalid_title'; end if;
  if p_area is not null and p_area not in ('work', 'personal') then raise exception 'invalid_area'; end if;
  if p_time is not null and (p_due is null or p_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then raise exception 'invalid_time'; end if;
  if p_due is not null and p_due not between date '2000-01-01' and date '2100-01-01' then raise exception 'invalid_due'; end if;
  home := (select id from spaces where kind = 'personal' and owner_id = uid);
  if p_due is not null then
    due := (p_due::timestamp + coalesce(p_time, '12:00')::time) at time zone 'America/Sao_Paulo';
  end if;
  data := jsonb_strip_nulls(jsonb_build_object('time', p_time, 'area', case when p_area = 'work' then 'work' end));
  if p_parent is not null then
    select * into parent from items where id = p_parent and kind = 'task' and deleted_at is null and owner_id = uid;
    if not found then raise exception 'invalid_parent'; end if;
    insert into items (id, space_id, owner_id, kind, visibility, title, due_at, data, parent_task_id)
    values (new_id, parent.space_id, uid, 'task', parent.visibility, title, due, data, p_parent);
  else
    insert into items (id, space_id, owner_id, kind, visibility, title, due_at, data)
    values (new_id, home, uid, 'task', 'private', title, due, data);
  end if;
  return jsonb_build_object('id', new_id, 'title', title, 'due', p_due);
end $$;

-- Só tarefas da própria pessoa ou compartilhadas de que ela participa. Tarefa que se repete só pelo app.
create function ai_task_for(p_user uuid, p_id uuid) returns items
language plpgsql security definer set search_path = public as $$
declare t items%rowtype;
begin
  select * into t from items
   where id = p_id and kind = 'task' and deleted_at is null and space_id in (select ai_my_spaces(p_user))
     and (owner_id = p_user or visibility = 'shared');
  if not found then raise exception 'not_found'; end if;
  return t;
end $$;
revoke all on function ai_task_for(uuid, uuid) from public, anon, authenticated;

create function ai_set_task_done(p_hash text, p_id uuid, p_done boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'write'); t items;
begin
  t := ai_task_for(uid, p_id);
  if t.data ? 'repeat' then raise exception 'repeating_task'; end if;
  update items set done_at = case when p_done then now() else null end where id = t.id;
  return jsonb_build_object('id', t.id, 'done', p_done);
end $$;

create function ai_reschedule_task(p_hash text, p_id uuid, p_due date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'write'); t items;
begin
  t := ai_task_for(uid, p_id);
  if p_due is null or p_due not between date '2000-01-01' and date '2100-01-01' then raise exception 'invalid_due'; end if;
  update items set due_at = (p_due::timestamp + coalesce(t.data->>'time', '12:00')::time) at time zone 'America/Sao_Paulo'
   where id = t.id;
  return jsonb_build_object('id', t.id, 'due', p_due);
end $$;

-- Excluir vai para a lixeira de 30 dias, então dá para desfazer pelo app. Só quem criou exclui.
create function ai_delete_task(p_hash text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'write'); t items;
begin
  t := ai_task_for(uid, p_id);
  if t.owner_id <> uid then raise exception 'not_found'; end if;
  update items set deleted_at = now() where id = t.id;
  return jsonb_build_object('id', t.id, 'deleted', true, 'recoverable_days', 30);
end $$;

create function ai_check_habit(p_hash text, p_id uuid, p_day date default null, p_done boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'write'); h items; day date := coalesce(p_day, ai_today_sp());
begin
  select * into h from items
   where id = p_id and kind = 'habit' and deleted_at is null and space_id in (select ai_my_spaces(uid))
     and (owner_id = uid or visibility = 'shared');
  if not found then raise exception 'not_found'; end if;
  if day > ai_today_sp() or day < ai_today_sp() - 60 then raise exception 'invalid_day'; end if;
  if h.data ? 'tracker' then raise exception 'goal_habit'; end if;
  if p_done then
    insert into habit_checks (item_id, day, user_id) values (h.id, day, uid) on conflict do nothing;
  else
    delete from habit_checks where item_id = h.id and day = day and user_id = uid;
  end if;
  return jsonb_build_object('id', h.id, 'day', day, 'done', p_done);
end $$;

create function ai_add_list_item(p_hash text, p_list text, p_title text, p_quantity text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'write'); title text := btrim(coalesce(p_title, '')); qty text := nullif(btrim(coalesce(p_quantity, '')), '');
        home uuid; new_id uuid := gen_random_uuid();
begin
  if p_list not in ('market', 'house', 'wishes') then raise exception 'invalid_list'; end if;
  if length(title) not between 1 and 200 then raise exception 'invalid_title'; end if;
  if qty is not null and length(qty) > 20 then raise exception 'invalid_quantity'; end if;
  home := (select id from spaces where kind = 'personal' and owner_id = uid);
  insert into items (id, space_id, owner_id, kind, visibility, title, data)
  values (new_id, home, uid, 'list_item', 'private', title,
          jsonb_strip_nulls(jsonb_build_object('list', p_list, 'price_cents', null, 'quantity', qty)));
  return jsonb_build_object('id', new_id, 'title', title, 'list', p_list);
end $$;

create function ai_check_list_item(p_hash text, p_id uuid, p_done boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'write'); i items;
begin
  select * into i from items
   where id = p_id and kind = 'list_item' and deleted_at is null and space_id in (select ai_my_spaces(uid))
     and (visibility <> 'private' or owner_id = uid);
  if not found then raise exception 'not_found'; end if;
  update items set done_at = case when p_done then now() else null end where id = i.id;
  return jsonb_build_object('id', i.id, 'done', p_done);
end $$;

revoke all on function ai_ping, ai_tasks, ai_habits, ai_today, ai_list_items, ai_money, ai_create_task,
  ai_set_task_done, ai_reschedule_task, ai_delete_task, ai_check_habit, ai_add_list_item, ai_check_list_item from public;
grant execute on function ai_ping, ai_tasks, ai_habits, ai_today, ai_list_items, ai_money, ai_create_task,
  ai_set_task_done, ai_reschedule_task, ai_delete_task, ai_check_habit, ai_add_list_item, ai_check_list_item to anon, authenticated;
