-- Aurevo: área de trabalho em tarefas e hábitos. Só "work" fica guardado; sem o campo, o item é pessoal.
-- A versão anterior do app ignora o campo.

alter table items add constraint item_area_is_valid check (
  not coalesce(data ? 'area', false)
  or (kind in ('task','habit') and data->>'area' = 'work'));
