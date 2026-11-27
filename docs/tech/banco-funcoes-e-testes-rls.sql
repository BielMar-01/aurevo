-- SUBSTITUÍDO: rascunho histórico, com falhas de segurança. Não execute.
-- A versão válida está em packages/db/supabase/migrations/.

-- Aurevo: migração 2 (funções de negócio no banco) + testes de RLS (pgTAP).
-- Rascunho para revisão: ainda não executado em nenhum banco.

-- ---------- Ajustes de tabelas ----------
alter table invites add column if not exists used_by uuid references profiles(id);
alter table spaces  add column if not exists settings jsonb not null default '{}';
-- settings: {"daily_point_cap":30,"max_members":null}

create table if not exists space_shares (          -- o que cada pessoa escolheu compartilhar no espaço
  space_id uuid not null references spaces(id) on delete cascade,
  user_id  uuid not null references profiles(id),
  key      text not null,                          -- 'house_bills','shopping','goals','personal_finance',...
  enabled  boolean not null default false,
  primary key (space_id, user_id, key)
);
alter table space_shares enable row level security;
create policy shares_read on space_shares for select using (is_member(space_id));
create policy shares_own  on space_shares for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Funções auxiliares ----------
create or replace function is_guardian(sp uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members
                 where space_id = sp and user_id = auth.uid() and left_at is null
                   and role in ('owner','guardian'));
$$;

-- Pré-visualização do convite: só o necessário, nenhum dado do espaço.
create or replace function preview_invite(p_code text)
returns table (space_kind space_kind, inviter_name text, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.kind, p.display_name, i.expires_at
  from invites i join spaces s on s.id = i.space_id join profiles p on p.id = i.created_by
  where i.code = upper(p_code) and i.used_at is null and i.revoked_at is null and i.expires_at > now();
$$;

-- Aceitar convite: valida, cria o vínculo e grava as escolhas de compartilhamento.
-- Escolhas ausentes ficam DESLIGADAS (nada pessoal é compartilhado por padrão).
create or replace function accept_invite(p_code text, p_shares jsonb default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  inv invites%rowtype;
  sp  spaces%rowtype;
  nm  text;
  k   text;
  cap int;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into inv from invites where code = upper(p_code) for update;
  if not found then raise exception 'invite_invalid'; end if;
  if inv.revoked_at is not null or inv.used_at is not null or inv.expires_at <= now() then
    raise exception 'invite_unavailable';
  end if;
  select * into sp from spaces where id = inv.space_id;
  -- Casal com 2 pessoas por padrão (decisão pendente de confirmação; ajustável em settings.max_members)
  cap := coalesce((sp.settings->>'max_members')::int, case when sp.kind = 'couple' then 2 end);
  if cap is not null and (select count(*) from space_members
                          where space_id = sp.id and left_at is null and user_id is not null) >= cap then
    raise exception 'space_full';
  end if;
  select display_name into nm from profiles where id = uid;
  insert into space_members (space_id, user_id, display_name, role)
  values (sp.id, uid, coalesce(nm, 'Membro'), 'member')
  on conflict (space_id, user_id) do update set left_at = null;
  for k in select jsonb_object_keys(coalesce(p_shares, '{}')) loop
    insert into space_shares (space_id, user_id, key, enabled)
    values (sp.id, uid, k, coalesce((p_shares->>k)::boolean, false))
    on conflict (space_id, user_id, key) do update set enabled = excluded.enabled;
  end loop;
  update invites set used_at = now(), used_by = uid where id = inv.id;
  return sp.id;
end $$;

-- Sair do espaço: o histórico compartilhado fica; o que é seu continua seu.
create or replace function leave_space(p_space uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r member_role;
begin
  select role into r from space_members
   where space_id = p_space and user_id = uid and left_at is null;
  if not found then raise exception 'not_a_member'; end if;
  if r = 'owner' and exists (select 1 from space_members
        where space_id = p_space and left_at is null and user_id is not null and user_id <> uid) then
    raise exception 'owner_must_transfer_first';
  end if;
  update space_members set left_at = now() where space_id = p_space and user_id = uid;
  update space_shares set enabled = false where space_id = p_space and user_id = uid;
end $$;

-- Resumo compartilhado derivado de dado privado ("Só o resumo").
create or replace function publish_summary(p_space uuid, p_title text, p_data jsonb default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); new_id uuid;
begin
  if not is_member(p_space) then raise exception 'not_a_member'; end if;
  insert into items (space_id, owner_id, kind, visibility, title, data)
  values (p_space, uid, 'summary', 'shared', p_title, p_data) returning id into new_id;
  return new_id;
end $$;

-- Aprovar missão Kids (apenas responsável). Idempotente; respeita o teto diário de pontos EXTRA.
create or replace function approve_mission(p_item uuid, p_member uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare
  it items%rowtype; pts int; cap int; used int; granted int;
begin
  select * into it from items where id = p_item for update;
  if not found or it.kind <> 'kid_mission' then raise exception 'mission_not_found'; end if;
  if not is_guardian(it.space_id) then raise exception 'guardian_only'; end if;
  if it.data->>'status' = 'approved' then return 0; end if;
  if it.data->>'status' <> 'pending_approval' then raise exception 'mission_not_pending'; end if;
  pts := coalesce((it.data->>'points')::int, 0);
  if coalesce((it.data->>'obligation')::boolean, false) then pts := 0; end if;   -- obrigação não gera pontos
  select coalesce((settings->>'daily_point_cap')::int, 30) into cap from spaces where id = it.space_id;
  select coalesce(sum(delta), 0) into used from point_ledger
   where member_id = p_member and delta > 0 and created_at::date = current_date;
  granted := greatest(0, least(pts, cap - used));
  update items set data = data || jsonb_build_object('status','approved','granted',granted),
                   done_at = now(), updated_at = now() where id = p_item;
  if granted > 0 then
    insert into point_ledger (space_id, member_id, delta, reason, approved_by)
    values (it.space_id, p_member, granted, 'Missão: ' || it.title, auth.uid());
  end if;
  return granted;
end $$;

-- Recusar missão: volta para "a fazer", sem punição.
create or replace function reject_mission(p_item uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare it items%rowtype;
begin
  select * into it from items where id = p_item for update;
  if not found or it.kind <> 'kid_mission' then raise exception 'mission_not_found'; end if;
  if not is_guardian(it.space_id) then raise exception 'guardian_only'; end if;
  update items set data = data || jsonb_build_object('status','todo','note',p_note), updated_at = now()
   where id = p_item;
end $$;

-- Resgatar recompensa (apenas responsável confirma). Saldo nunca fica negativo.
-- Recompensa em dinheiro vira crédito virtual registrado; a Aurevo NÃO movimenta dinheiro.
create or replace function redeem_reward(p_space uuid, p_member uuid, p_cost int, p_reason text, p_money_cents bigint default 0)
returns void language plpgsql security definer set search_path = public as $$
declare bal int;
begin
  if not is_guardian(p_space) then raise exception 'guardian_only'; end if;
  if p_cost <= 0 then raise exception 'invalid_cost'; end if;
  perform 1 from space_members where id = p_member and space_id = p_space for update;
  select coalesce(sum(delta), 0) into bal from point_ledger where member_id = p_member;
  if bal < p_cost then raise exception 'insufficient_points'; end if;
  insert into point_ledger (space_id, member_id, delta, reason, approved_by)
  values (p_space, p_member, -p_cost,
          p_reason || case when p_money_cents > 0 then ' (crédito virtual de ' || p_money_cents || ' centavos; pagar por fora)' else '' end,
          auth.uid());
end $$;

revoke all on function accept_invite, preview_invite, leave_space, publish_summary,
                       approve_mission, reject_mission, redeem_reward from public;
grant execute on function accept_invite, preview_invite, leave_space, publish_summary,
                          approve_mission, reject_mission, redeem_reward to authenticated;

-- ======================= TESTES DE RLS (pgTAP) =======================
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap;
select plan(14);

-- Usuários: gabriel (dono), mariana (casal), intruso (fora do espaço)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a','gabriel@t.dev'),
  ('00000000-0000-0000-0000-00000000000b','mariana@t.dev'),
  ('00000000-0000-0000-0000-00000000000c','intruso@t.dev');
insert into profiles (id, display_name) values
  ('00000000-0000-0000-0000-00000000000a','Gabriel'),
  ('00000000-0000-0000-0000-00000000000b','Mariana'),
  ('00000000-0000-0000-0000-00000000000c','Intruso');
insert into spaces (id, kind, name, owner_id) values
  ('11111111-1111-1111-1111-111111111111','couple','Casal','00000000-0000-0000-0000-00000000000a'),
  ('22222222-2222-2222-2222-222222222222','family','Família','00000000-0000-0000-0000-00000000000a');
insert into space_members (space_id, user_id, display_name, role) values
  ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','Gabriel','owner'),
  ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000000a','Gabriel','owner');
insert into items (id, space_id, owner_id, kind, visibility, title) values
  ('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','task','private','Privado do Gabriel'),
  ('aaaaaaaa-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','list_item','shared','Comprar leite');
insert into invites (id, space_id, created_by, code) values
  ('bbbbbbbb-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','AUR-TEST1'),
  ('bbbbbbbb-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','AUR-EXPIR');
update invites set expires_at = now() - interval '1 day' where code = 'AUR-EXPIR';

set local role authenticated;

-- 1-2: Mariana aceita o convite (sem compartilhar nada pessoal)
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select lives_ok($$select accept_invite('AUR-TEST1','{"shopping":true,"personal_finance":false}')$$, 'convite válido é aceito');
select is((select enabled from space_shares where user_id='00000000-0000-0000-0000-00000000000b' and key='personal_finance'),
          false, 'finanças pessoais ficam desligadas');

-- 3-4: o que Mariana vê e não vê
select is((select count(*)::int from items where title='Privado do Gabriel'), 0, 'Mariana NÃO vê item privado');
select is((select count(*)::int from items where title='Comprar leite'), 1, 'Mariana vê item compartilhado');

-- 5: Mariana não altera item privado do Gabriel
select is((with u as (update items set title='hack' where id='aaaaaaaa-0000-0000-0000-000000000001' returning 1) select count(*)::int from u),
          0, 'Mariana NÃO altera item privado');

-- 6: convite é de uso único
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok($$select accept_invite('AUR-TEST1')$$, 'invite_unavailable', 'convite usado não vale de novo');
-- 7: convite expirado
select throws_ok($$select accept_invite('AUR-EXPIR')$$, 'invite_unavailable', 'convite expirado é recusado');
-- 8: intruso não vê nada do espaço
select is((select count(*)::int from items), 0, 'quem não é membro não vê nenhum item');
-- 9: pré-visualização não vaza dados do espaço
select is((select count(*)::int from preview_invite('AUR-EXPIR')), 0, 'convite expirado não tem pré-visualização');

-- 10: ninguém grava pontos diretamente
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$insert into point_ledger (space_id, member_id, delta, reason)
                    values ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 99, 'trapaça')$$,
                 '42501', null, 'escrita direta em pontos é bloqueada');

-- 11-12: aprovação de missão só por responsável
reset role;
insert into space_members (id, space_id, display_name, role) values
  ('cccccccc-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','Alice','dependent');
insert into items (id, space_id, owner_id, kind, visibility, title, data) values
  ('aaaaaaaa-0000-0000-0000-000000000003','22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000000a','kid_mission','shared','Arrumar a cama','{"points":10,"status":"pending_approval"}');
insert into space_members (space_id, user_id, display_name, role) values
  ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000000b','Mariana','member');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$select approve_mission('aaaaaaaa-0000-0000-0000-000000000003','cccccccc-0000-0000-0000-000000000001')$$,
                 'guardian_only', 'membro comum não aprova missão');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is(approve_mission('aaaaaaaa-0000-0000-0000-000000000003','cccccccc-0000-0000-0000-000000000001'), 10, 'responsável aprova e a criança ganha 10 pontos');

-- 13: aprovar de novo não duplica pontos
select is(approve_mission('aaaaaaaa-0000-0000-0000-000000000003','cccccccc-0000-0000-0000-000000000001'), 0, 'aprovação é idempotente');

-- 14: não resgata mais do que o saldo
select throws_ok($$select redeem_reward('22222222-2222-2222-2222-222222222222','cccccccc-0000-0000-0000-000000000001',50,'Sorvete')$$,
                 'insufficient_points', 'resgate acima do saldo é recusado');

select * from finish();
rollback;
