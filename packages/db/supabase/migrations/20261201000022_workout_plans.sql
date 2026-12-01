-- Aurevo: Treinos, primeira entrega. Fichas e exercícios próprios.
-- A ficha nasce no espaço Pessoal ("Só você") e pode ser compartilhada com o Casal ou a Família.
-- Quem está no espaço vê; só quem criou muda. O registro do treino (próxima entrega) é à parte.

-- ---------- Regras dos exercícios de uma ficha (as mesmas de packages/core/src/workout.ts) ----------
create function workout_number_ok(p jsonb, p_min int, p_max int) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(case when jsonb_typeof(p) = 'number'
           then p::text::numeric between p_min and p_max and p::text::numeric % 1 = 0
         end, false);
$$;

create function workout_text_ok(p jsonb, p_max int) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(jsonb_typeof(p) = 'string' and length(trim(p #>> '{}')) between 1 and p_max, false);
$$;

create function workout_entries_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
declare e jsonb; seen text[] := '{}';
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 40 then return false; end if;
  for e in select value from jsonb_array_elements(p) loop
    if jsonb_typeof(e) <> 'object'
       or e - array['id','exercise','name','muscle','sets','reps','seconds','load_g','rest_s'] <> '{}'::jsonb
       or coalesce(e->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or e->>'id' = any(seen)
       or not workout_text_ok(e->'exercise', 60)
       or not workout_text_ok(e->'name', 60)
       or coalesce(e->>'muscle', '') not in ('chest','back','shoulders','biceps','triceps','forearm',
            'core','quads','hamstrings','glutes','calves','full')
       or not workout_number_ok(e->'sets', 1, 20)
       or (e ? 'reps') = (e ? 'seconds')
       or (e ? 'reps' and not workout_number_ok(e->'reps', 1, 999))
       or (e ? 'seconds' and not workout_number_ok(e->'seconds', 1, 7200))
       or (e ? 'load_g' and not workout_number_ok(e->'load_g', 0, 1000000))
       or not workout_number_ok(e->'rest_s', 0, 900) then
      return false;
    end if;
    seen := seen || (e->>'id');
  end loop;
  return true;
end $$;

-- ---------- Fichas ----------
create table workout_plans (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces(id) on delete cascade,
  owner_id uuid not null references profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  entries jsonb not null default '[]' check (workout_entries_ok(entries)),
  -- Muda a cada gravação: quem edita em dois aparelhos não apaga o que o outro fez.
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on workout_plans (space_id);
create index on workout_plans (owner_id);

create function stamp_workout_plan() returns trigger
language plpgsql set search_path = public as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end $$;
create trigger workout_plans_stamp before update on workout_plans
  for each row execute function stamp_workout_plan();

revoke all on workout_plans from anon, authenticated;
grant select, delete, insert (id, space_id, owner_id, name, entries),
  update (space_id, name, entries) on workout_plans to authenticated;
alter table workout_plans enable row level security;
create policy workout_plans_read on workout_plans for select using (is_member(space_id));
create policy workout_plans_insert on workout_plans for insert
  with check (owner_id = auth.uid() and is_member(space_id));
create policy workout_plans_update on workout_plans for update
  using (owner_id = auth.uid() and is_member(space_id))
  with check (owner_id = auth.uid() and is_member(space_id));
create policy workout_plans_delete on workout_plans for delete
  using (owner_id = auth.uid() and is_member(space_id));

-- A ficha é de quem criou: ao sair do espaço, ou se ele acabar, ela volta para "Só você".
create function return_member_workout_plans() returns trigger
language plpgsql security definer set search_path = public as $$
declare home uuid := personal_space_of(old.user_id);
begin
  if home is not null and home <> old.space_id then
    update workout_plans set space_id = home
     where space_id = old.space_id and owner_id = old.user_id;
  end if;
  return null;
end $$;
create trigger members_return_workout_plans after update on space_members
  for each row when (old.user_id is not null and old.left_at is null and new.left_at is not null)
  execute function return_member_workout_plans();

create function return_space_workout_plans() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update workout_plans p set space_id = personal_space_of(p.owner_id)
   where p.space_id = old.id and personal_space_of(p.owner_id) is not null;
  return old;
end $$;
create trigger spaces_return_workout_plans before delete on spaces
  for each row when (old.kind <> 'personal')
  execute function return_space_workout_plans();

-- ---------- Exercícios criados pela pessoa: só dela ----------
create table custom_exercises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  muscle text not null check (muscle in ('chest','back','shoulders','biceps','triceps','forearm',
    'core','quads','hamstrings','glutes','calves','full')),
  modality text not null check (modality in ('gym','kettlebell','cross','fight','running',
    'bodyweight','mobility','other')),
  created_at timestamptz not null default now()
);
create index on custom_exercises (owner_id);
revoke all on custom_exercises from anon, authenticated;
grant select, delete, insert (id, owner_id, name, muscle, modality) on custom_exercises to authenticated;
alter table custom_exercises enable row level security;
create policy custom_exercises_own on custom_exercises for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ---------- Atalho em Hoje, que a pessoa pode esconder ----------
alter table profiles drop constraint profiles_hidden_today_check;
alter table profiles add constraint profiles_hidden_today_check
  check (hidden_today <@ array['tasks','habits','money','bills','lists','week','workouts']);

-- ---------- Privilégios ----------
-- As regras de checagem rodam com a permissão de quem grava.
revoke all on function workout_number_ok, workout_text_ok, workout_entries_ok from public, anon;
grant execute on function workout_number_ok, workout_text_ok, workout_entries_ok to authenticated;
revoke all on function stamp_workout_plan, return_member_workout_plans, return_space_workout_plans
  from public, anon, authenticated;
