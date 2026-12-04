-- Aurevo: as ações do administrador geral também exigem a verificação em duas etapas (como o resto do painel).
create or replace function require_owner() returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner() or coalesce(auth.jwt()->>'aal', '') <> 'aal2' then
    raise exception 'not_owner';
  end if;
  return auth.uid();
end $$;
revoke all on function require_owner() from public, anon, authenticated;
