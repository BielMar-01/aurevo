-- Aurevo: bloco D. Primeiro acesso: a recepção e os primeiros passos.
-- welcomed_at: quando a pessoa passou pela recepção (nulo: ainda não).
-- checklist_hidden: dispensou o cartão de primeiros passos.

alter table profiles add column welcomed_at timestamptz;
alter table profiles add column checklist_hidden boolean not null default false;

-- Quem já usava o app não passa pela recepção nem vê os primeiros passos.
update profiles set welcomed_at = now(), checklist_hidden = true;

grant update (welcomed_at, checklist_hidden) on profiles to authenticated;
