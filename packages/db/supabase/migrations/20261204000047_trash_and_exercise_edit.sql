-- Aurevo: lixeira de 30 dias e edição de exercício próprio.

-- Exercício próprio: a pessoa pode mudar nome, músculo e modalidade (as fichas guardam o nome de quando entraram).
grant update (name, muscle, modality) on custom_exercises to authenticated;

-- Lixeira: tarefas, hábitos e itens de lista excluídos ficam 30 dias e podem voltar. Depois somem de vez
-- (as marcações e as ligações com metas e grupos vão junto). Dinheiro e contas não passam por aqui.
create function purge_trash() returns int
language plpgsql security definer set search_path = public as $$
declare removed int;
begin
  with gone as (
    delete from items
     where deleted_at is not null
       and deleted_at < now() - interval '30 days'
       and kind in ('task', 'habit', 'list_item')
    returning 1)
  select count(*) into removed from gone;
  return removed;
end $$;
revoke all on function purge_trash() from public, anon, authenticated;

select cron.schedule('aurevo-lixeira', '40 6 * * *', $job$select public.purge_trash()$job$);
