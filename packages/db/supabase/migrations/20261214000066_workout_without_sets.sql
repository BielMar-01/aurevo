-- Aurevo: o treino entra no histórico mesmo sem séries marcadas, pesos ou repetições (RN-199).
-- Antes, cada exercício registrado precisava de ao menos 1 série. Agora a lista de séries pode
-- estar vazia: o treino guarda a data, a duração e os exercícios; séries e carga são opcionais.
-- A mesma regra está em packages/core/src/workout-session.ts. Treinos já guardados continuam válidos.
create or replace function workout_log_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
declare e jsonb; s jsonb; seen text[] := '{}';
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) not between 1 and 40 then
    return false;
  end if;
  for e in select value from jsonb_array_elements(p) loop
    if jsonb_typeof(e) <> 'object'
       or e - array['id','exercise','name','muscle','rest_s','sets'] <> '{}'::jsonb
       or coalesce(e->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or e->>'id' = any(seen)
       or not workout_text_ok(e->'exercise', 60)
       or not workout_text_ok(e->'name', 60)
       or coalesce(e->>'muscle', '') not in ('chest','back','shoulders','biceps','triceps','forearm',
            'core','quads','hamstrings','glutes','calves','full')
       or not workout_number_ok(e->'rest_s', 0, 900)
       or coalesce(jsonb_typeof(e->'sets'), '') <> 'array' then
      return false;
    end if;
    if jsonb_array_length(e->'sets') not between 0 and 20 then return false; end if;
    for s in select value from jsonb_array_elements(e->'sets') loop
      if not workout_set_ok(s) then return false; end if;
    end loop;
    seen := seen || (e->>'id');
  end loop;
  return true;
end $$;
