-- Aurevo: o tipo de cada série do treino registrado (aquecimento, preparatória, de trabalho, drop
-- set, bi-set, tri-set, rest-pause, até a falha). Sem tipo, vale "de trabalho": os treinos já
-- guardados continuam válidos. A mesma regra está em packages/core/src/workout-session.ts.
create or replace function workout_set_ok(p jsonb) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(case when jsonb_typeof(p) = 'object' then
    p - array['reps','seconds','load_g','type'] = '{}'::jsonb
    and (p ? 'reps') <> (p ? 'seconds')
    and (not p ? 'reps' or workout_number_ok(p->'reps', 1, 999))
    and (not p ? 'seconds' or workout_number_ok(p->'seconds', 1, 7200))
    and (not p ? 'load_g' or workout_number_ok(p->'load_g', 0, 1000000))
    and (not p ? 'type' or coalesce(p->>'type', '') in
         ('work','warmup','prep','drop','biset','triset','restpause','failure'))
  end, false);
$$;
