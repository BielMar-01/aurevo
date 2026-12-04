-- Aurevo: programas de treino. Um programa organiza as fichas da pessoa por dia da semana durante
-- algumas semanas, com um aumento sugerido de carga por semana. É só da própria pessoa.

create function workout_program_slots_ok(slots jsonb) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select jsonb_typeof(slots) = 'object'
    and not exists (
      select 1 from jsonb_each(slots) s
      where s.key !~ '^[0-6]$'
         or jsonb_typeof(s.value) <> 'string'
         or (s.value #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    )
$$;

create table workout_programs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  weeks int not null check (weeks between 1 and 12),
  start_day date not null check (start_day between date '2000-01-01' and date '2100-01-01'),
  -- Dia da semana (0 = domingo) -> id da ficha. Sem a chave, o dia é de descanso.
  slots jsonb not null check (workout_program_slots_ok(slots) and slots <> '{}'::jsonb),
  -- Aumento sugerido de carga a cada semana, em % (0 a 10).
  progress_pct int not null default 0 check (progress_pct between 0 and 10),
  created_at timestamptz not null default now()
);
create index on workout_programs (owner_id, start_day desc);

create function workout_program_limit() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if (select count(*) from workout_programs where owner_id = new.owner_id) >= 10 then
    raise exception 'limite de programas' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function workout_program_limit() from public, anon, authenticated;
create trigger workout_programs_limit before insert on workout_programs
  for each row execute function workout_program_limit();

revoke all on workout_programs from anon, authenticated;
grant select, delete, insert (owner_id, name, weeks, start_day, slots, progress_pct) on workout_programs to authenticated;
alter table workout_programs enable row level security;
create policy workout_programs_own on workout_programs for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
