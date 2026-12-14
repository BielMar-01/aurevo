-- Aurevo: ícone de cada lista criada. O nome é uma chave da galeria do app ("fruit", "home"...);
-- sem valor, a lista fica sem ícone. Quem está no espaço da lista pode trocar, como no nome.
alter table lists add column icon text check (icon ~ '^[a-z-]{1,30}$');
grant update (icon) on lists to authenticated;
