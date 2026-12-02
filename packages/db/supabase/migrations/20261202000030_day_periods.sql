-- Aurevo: períodos do dia (manhã, tarde e noite) em tarefas e hábitos.
-- A pessoa liga em Configurações; desligado, nada muda. A versão anterior do app ignora as duas coisas.

alter table profiles add column day_periods boolean not null default false;
grant update (day_periods) on profiles to authenticated;

-- O período fica no item, ao lado dos outros campos escolhidos. Só tarefa e hábito têm período.
alter table items add constraint item_period_is_valid check (
  not coalesce(data ? 'period', false)
  or (kind in ('task','habit') and data->>'period' in ('morning','afternoon','evening')));
