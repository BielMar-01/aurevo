-- Aurevo: Treinos, segunda entrega. O registro dos treinos feitos.
-- O registro é só de quem treinou, mesmo quando a ficha é compartilhada. O treino em andamento
-- fica no aparelho; aqui chega só o terminado, inclusive depois, se foi feito sem internet.

-- As mesmas regras de packages/core/src/workout-session.ts (workoutLogSchema).
create function workout_set_ok(p jsonb) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(case when jsonb_typeof(p) = 'object' then
    p - array['reps','seconds','load_g'] = '{}'::jsonb
    and (p ? 'reps') <> (p ? 'seconds')
    and (not p ? 'reps' or workout_number_ok(p->'reps', 1, 999))
    and (not p ? 'seconds' or workout_number_ok(p->'seconds', 1, 7200))
    and (not p ? 'load_g' or workout_number_ok(p->'load_g', 0, 1000000))
  end, false);
$$;

create function workout_log_ok(p jsonb) returns boolean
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
    if jsonb_array_length(e->'sets') not between 1 and 20 then return false; end if;
    for s in select value from jsonb_array_elements(e->'sets') loop
      if not workout_set_ok(s) then return false; end if;
    end loop;
    seen := seen || (e->>'id');
  end loop;
  return true;
end $$;

create table workout_logs (
  -- Vem do aparelho: reenviar o mesmo treino não grava duas vezes.
  id uuid primary key,
  owner_id uuid not null references profiles(id) on delete cascade,
  -- A ficha usada, se houve. Sem chave estrangeira: um treino feito sem internet precisa entrar
  -- mesmo que a ficha tenha sido excluída nesse meio-tempo.
  plan_id uuid,
  name text not null check (length(trim(name)) between 1 and 60),
  started_at timestamptz not null,
  finished_at timestamptz not null,
  seconds int not null check (seconds between 0 and 86400),
  exercises jsonb not null check (workout_log_ok(exercises)),
  created_at timestamptz not null default now(),
  check (finished_at >= started_at)
);
create index on workout_logs (owner_id, started_at desc);
revoke all on workout_logs from anon, authenticated;
grant select, delete,
  insert (id, owner_id, plan_id, name, started_at, finished_at, seconds, exercises)
  on workout_logs to authenticated;
alter table workout_logs enable row level security;
create policy workout_logs_own on workout_logs for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Treinar conta como dia ativo, no dia em que o treino foi feito.
create function track_workout_activity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    perform mark_active(auth.uid(), (new.started_at at time zone 'America/Sao_Paulo')::date);
  end if;
  return null;
end $$;
create trigger workout_logs_activity after insert on workout_logs
  for each row execute function track_workout_activity();

revoke all on function workout_set_ok, workout_log_ok from public, anon;
grant execute on function workout_set_ok, workout_log_ok to authenticated;
revoke all on function track_workout_activity from public, anon, authenticated;
