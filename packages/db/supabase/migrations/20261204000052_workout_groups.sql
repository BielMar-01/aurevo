-- Aurevo: ficha mãe (grupo) com subfichas (RN-178). A ficha mãe, como "Hipertrofia", só guarda subfichas
-- ("Ombro", "Costas", "Tiro"); os exercícios ficam nas subfichas. Um nível só, no mesmo espaço e do mesmo dono.

alter table workout_plans add column is_group boolean not null default false;
alter table workout_plans add column parent_id uuid references workout_plans(id) on delete cascade;
create index on workout_plans (parent_id) where parent_id is not null;
alter table workout_plans add constraint workout_group_is_empty check (not is_group or (entries = '[]'::jsonb and parent_id is null));
grant insert (is_group, parent_id) on workout_plans to authenticated;

create function guard_workout_group() returns trigger
language plpgsql security definer set search_path = public as $$
declare parent workout_plans%rowtype;
begin
  if tg_op = 'UPDATE' then
    if new.parent_id is distinct from old.parent_id or new.is_group <> old.is_group then
      raise exception 'immutable_column';
    end if;
    return new;
  end if;
  if new.parent_id is null then return new; end if;
  select * into parent from workout_plans where id = new.parent_id;
  if not found or not parent.is_group or parent.owner_id <> new.owner_id or parent.space_id <> new.space_id then
    raise exception 'invalid_parent';
  end if;
  if (select count(*) from workout_plans where parent_id = parent.id) >= 20 then
    raise exception 'subplan_limit' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function guard_workout_group() from public, anon, authenticated;
create trigger workout_plans_group_guard before insert or update on workout_plans
  for each row execute function guard_workout_group();

-- Mudar o espaço da ficha mãe leva as subfichas, para continuarem juntas.
create function move_workout_group() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_group and new.space_id <> old.space_id then
    update workout_plans set space_id = new.space_id where parent_id = new.id;
  end if;
  return null;
end $$;
revoke all on function move_workout_group() from public, anon, authenticated;
create trigger workout_plans_group_move after update of space_id on workout_plans
  for each row execute function move_workout_group();
