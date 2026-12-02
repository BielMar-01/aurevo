-- Aurevo: Grupos, primeira parte. O novo tipo de espaço fica sozinho nesta migração porque um valor
-- de enum recém-criado não pode ser usado na mesma transação.
alter type space_kind add value if not exists 'group';
