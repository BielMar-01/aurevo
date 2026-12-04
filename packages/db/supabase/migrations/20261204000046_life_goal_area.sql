-- Aurevo: área de trabalho nas metas de vida. Só "work" fica guardado; sem o campo, a meta é pessoal.
alter table life_goals add column area text check (area is null or area = 'work');
grant insert (area), update (area) on life_goals to authenticated;
