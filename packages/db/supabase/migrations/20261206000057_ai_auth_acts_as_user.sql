-- Aurevo: dentro de uma chamada autenticada por token, o banco passa a tratar a pessoa dona do token como quem
-- agiu (auth.uid()), para as regras de exclusão, atividade e versão dos dados valerem como valem no app.
create or replace function ai_auth(p_hash text, p_need text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t api_tokens; calls int; this_minute timestamptz := date_trunc('minute', now());
begin
  select * into t from api_tokens
   where token_hash = p_hash and revoked_at is null and (expires_at is null or expires_at > now());
  if not found then raise exception 'invalid_token'; end if;
  if not (p_need = any(t.scopes) or (p_need = 'read' and 'write' = any(t.scopes))) then
    raise exception 'missing_scope';
  end if;
  insert into api_calls as c (token_id, minute, n) values (t.id, this_minute, 1)
  on conflict (token_id, minute) do update set n = c.n + 1
  returning c.n into calls;
  if calls > 120 then raise exception 'rate_limited'; end if;
  if random() < 0.02 then delete from api_calls where api_calls.minute < now() - interval '1 hour'; end if;
  if t.last_used_at is null or t.last_used_at < now() - interval '1 minute' then
    update api_tokens set last_used_at = now() where id = t.id;
  end if;
  -- Só vale dentro desta chamada (is_local).
  perform set_config('request.jwt.claims', jsonb_build_object('sub', t.user_id, 'role', 'authenticated')::text, true);
  return t.user_id;
end $$;
revoke all on function ai_auth(text, text) from public, anon, authenticated;
