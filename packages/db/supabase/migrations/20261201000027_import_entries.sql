-- Aurevo: bloco E. Importar um extrato: várias linhas de uma vez, cada uma pelas mesmas regras de
-- um lançamento feito à mão (add_entry). O identificador de cada linha vem do aparelho e é o
-- mesmo para a mesma conta e a mesma linha, então importar o mesmo extrato de novo não duplica.

create function import_entries(p_account uuid, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := require_user();
  r jsonb;
  op uuid;
  imported int := 0;
  already int := 0;
  failed jsonb := '[]'::jsonb;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array'
     or jsonb_array_length(p_rows) not between 1 and 200 then
    raise exception 'invalid_rows';
  end if;
  perform require_own_account(p_account, uid);

  for r in select value from jsonb_array_elements(p_rows) loop
    begin
      if jsonb_typeof(r) <> 'object'
         or r - array['op','kind','amountCents','day','category','description'] <> '{}'::jsonb
         or coalesce(r->>'op', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or r->>'kind' not in ('income', 'expense')
         or jsonb_typeof(r->'amountCents') <> 'number'
         or coalesce(r->>'day', '') !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'invalid_row';
      end if;
      op := (r->>'op')::uuid;
      if exists (select 1 from transactions where client_op_id = op and owner_id = uid) then
        already := already + 1;
      else
        perform add_entry(op, p_account, (r->>'kind')::tx_kind, (r->>'amountCents')::bigint,
                          (r->>'day')::date, r->>'category', nullif(r->>'description', ''));
        imported := imported + 1;
      end if;
    exception when others then
      -- Uma linha com problema não derruba as outras; volta o motivo.
      failed := failed || jsonb_build_object('op', r->>'op', 'error', sqlerrm);
    end;
  end loop;

  return jsonb_build_object('imported', imported, 'existing', already, 'failed', failed);
end $$;

revoke all on function import_entries from public, anon;
grant execute on function import_entries to authenticated;
