-- Aurevo: ai_ping também diz o que o token pode fazer, para a ferramenta de IA mostrar só o que vale.
create or replace function ai_ping(p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := ai_auth(p_hash, 'read'); scopes text[];
begin
  select t.scopes into scopes from api_tokens t where t.token_hash = p_hash;
  return jsonb_build_object('ok', true, 'name', (select display_name from profiles where id = uid),
                            'today', ai_today_sp(), 'scopes', to_jsonb(scopes));
end $$;
