-- Aurevo: receitas. Uma lista criada pode ser uma receita: os itens são os ingredientes e o
-- passo a passo fica na própria lista, em ordem: [{id, title, text}], até 30 passos.
-- Quem está no espaço da lista edita os passos, como edita o nome.

create function recipe_steps_ok(p_steps jsonb) returns boolean
language sql immutable as $$
  select coalesce(
    jsonb_typeof(p_steps) = 'array'
    and jsonb_array_length(p_steps) <= 30
    and not exists (
      select 1 from jsonb_array_elements(p_steps) s
       where jsonb_typeof(s) <> 'object'
          or (select count(*) from jsonb_object_keys(s)) <> 3
          or not (s ?& array['id', 'title', 'text'])
          or jsonb_typeof(s->'id') <> 'string' or (s->>'id') !~ '^[a-z0-9]{4,12}$'
          or jsonb_typeof(s->'title') <> 'string' or length(trim(s->>'title')) not between 1 and 80
          or jsonb_typeof(s->'text') <> 'string' or length(s->>'text') > 2000)
    and (select count(distinct s->>'id') = jsonb_array_length(p_steps) from jsonb_array_elements(p_steps) s), false)
$$;

alter table lists add column recipe boolean not null default false;
alter table lists add column steps jsonb not null default '[]'::jsonb;
alter table lists add constraint list_steps_are_valid check (
  recipe_steps_ok(steps) and (recipe or steps = '[]'::jsonb));

grant insert (recipe) on lists to authenticated;
grant update (steps) on lists to authenticated;
