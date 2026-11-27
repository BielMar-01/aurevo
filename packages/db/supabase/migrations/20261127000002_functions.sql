-- Aurevo: funções de negócio no banco.

-- Pré-visualização do convite: só o necessário, nenhum dado do espaço (RN-022).
create function preview_invite(p_code text)
returns table (space_kind space_kind, inviter_name text, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.kind, p.display_name, i.expires_at
  from invites i join spaces s on s.id = i.space_id join profiles p on p.id = i.created_by
  where i.code = upper(p_code) and i.used_at is null and i.revoked_at is null and i.expires_at > now();
$$;

-- Aceitar convite: valida, cria o vínculo e grava as escolhas de compartilhamento.
-- Escolhas ausentes ficam DESLIGADAS (nada pessoal é compartilhado por padrão).
create function accept_invite(p_code text, p_shares jsonb default '{}')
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
  -- Casal com 2 pessoas por padrão (decisão pendente de confirmação; ajustável em settings.max_members)
  cap := coalesce((sp.settings->>'max_members')::int, case when sp.kind = 'couple' then 2 end);
  if cap is not null and (select count(*) from space_members
                          where space_id = sp.id and left_at is null and user_id is not null) >= cap then
    raise exception 'space_full';
  end if;
  select display_name into nm from profiles where id = uid;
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

-- Sair do espaço: o histórico compartilhado fica; o que é seu continua seu.
create function leave_space(p_space uuid) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r member_role;
begin
  if exists (select 1 from spaces where id = p_space and kind = 'personal') then
    raise exception 'cannot_leave_personal';
  end if;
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
create function publish_summary(p_space uuid, p_title text, p_data jsonb default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); new_id uuid;
begin
  if not is_member(p_space) then raise exception 'not_a_member'; end if;
  insert into items (space_id, owner_id, kind, visibility, title, data)
  values (p_space, uid, 'summary', 'shared', p_title, p_data) returning id into new_id;
  return new_id;
end $$;

-- Aprovar missão Kids (apenas responsável). Idempotente; respeita o teto diário de pontos.
create function approve_mission(p_item uuid, p_member uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare
  it items%rowtype; pts int; cap int; used int; granted int;
begin
  select * into it from items where id = p_item and deleted_at is null for update;
  if not found or it.kind <> 'kid_mission' then raise exception 'mission_not_found'; end if;
  if not is_guardian(it.space_id) then raise exception 'guardian_only'; end if;
  -- Trava a criança: duas aprovações simultâneas não estouram o teto.
  perform 1 from space_members
    where id = p_member and space_id = it.space_id and role = 'dependent' and left_at is null
    for update;
  if not found then raise exception 'child_not_found'; end if;
  if it.data->>'status' = 'approved' then return 0; end if;
  if it.data->>'status' is distinct from 'pending_approval' then
    raise exception 'mission_not_pending';
  end if;
  pts := coalesce((it.data->>'points')::int, 0);
  if coalesce((it.data->>'obligation')::boolean, false) then pts := 0; end if;   -- obrigação não gera pontos
  select coalesce((settings->>'daily_point_cap')::int, 30) into cap from spaces where id = it.space_id;
  select coalesce(sum(delta), 0) into used from point_ledger
   where member_id = p_member and delta > 0
     and (created_at at time zone 'America/Sao_Paulo')::date
         = (now() at time zone 'America/Sao_Paulo')::date;
  granted := greatest(0, least(pts, cap - used));
  update items set data = data || jsonb_build_object('status','approved','granted',granted),
                   done_at = now() where id = p_item;
  if granted > 0 then
    insert into point_ledger (space_id, member_id, delta, reason, approved_by)
    values (it.space_id, p_member, granted, 'Missão: ' || it.title, auth.uid());
  end if;
  return granted;
end $$;

-- Recusar missão: volta para "a fazer", sem punição.
create function reject_mission(p_item uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare it items%rowtype;
begin
  select * into it from items where id = p_item and deleted_at is null for update;
  if not found or it.kind <> 'kid_mission' then raise exception 'mission_not_found'; end if;
  if not is_guardian(it.space_id) then raise exception 'guardian_only'; end if;
  if it.data->>'status' is distinct from 'pending_approval' then
    raise exception 'mission_not_pending';
  end if;
  update items set data = data || jsonb_build_object('status','todo','note',p_note) where id = p_item;
end $$;

-- Resgatar recompensa (apenas responsável confirma). Saldo nunca fica negativo.
-- Recompensa em dinheiro vira crédito virtual registrado; a Aurevo NÃO movimenta dinheiro.
create function redeem_reward(p_space uuid, p_member uuid, p_cost int, p_reason text, p_money_cents bigint default 0)
returns void language plpgsql security definer set search_path = public as $$
declare bal int;
begin
  if not is_guardian(p_space) then raise exception 'guardian_only'; end if;
  if p_cost is null or p_cost <= 0 then raise exception 'invalid_cost'; end if;
  perform 1 from space_members
    where id = p_member and space_id = p_space and role = 'dependent' and left_at is null
    for update;
  if not found then raise exception 'child_not_found'; end if;
  select coalesce(sum(delta), 0) into bal from point_ledger where member_id = p_member;
  if bal < p_cost then raise exception 'insufficient_points'; end if;
  insert into point_ledger (space_id, member_id, delta, reason, approved_by)
  values (p_space, p_member, -p_cost,
          p_reason || case when p_money_cents > 0 then ' (crédito virtual de ' || p_money_cents || ' centavos; pagar por fora)' else '' end,
          auth.uid());
end $$;

revoke all on function accept_invite, preview_invite, leave_space, publish_summary,
                       approve_mission, reject_mission, redeem_reward from public, anon;
grant execute on function accept_invite, preview_invite, leave_space, publish_summary,
                          approve_mission, reject_mission, redeem_reward to authenticated;
-- Funções de gatilho não são chamadas por clientes.
revoke all on function handle_new_user, handle_new_space, guard_item_update,
                       guard_transaction_update from public, anon, authenticated;
