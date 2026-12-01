-- Aurevo: Treinos, quarta entrega. A pessoa pode ligar um hábito aos treinos: guardar um treino
-- marca o hábito no dia em que o treino foi feito, mesmo que o envio venha depois.

alter table profiles add column workout_habit_id uuid references items(id) on delete set null;
grant update (workout_habit_id) on profiles to authenticated;

-- A mesma marcação é mostrada na hora no aparelho (applyOperations, em packages/core/src/sync.ts).
create function mark_workout_habit() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); habit uuid; happened date;
begin
  if uid is null or uid <> new.owner_id then return null; end if;
  select workout_habit_id into habit from profiles where id = uid;
  if habit is null then return null; end if;
  happened := (new.started_at at time zone 'America/Sao_Paulo')::date;
  if happened > (now() at time zone 'America/Sao_Paulo')::date then return null; end if;
  -- As mesmas regras de quem marca à mão: um hábito vivo, num espaço em que a pessoa está,
  -- que é dela ou compartilhado.
  if not exists (
       select 1 from items i
        join space_members m on m.space_id = i.space_id and m.user_id = uid and m.left_at is null
        where i.id = habit and i.kind = 'habit' and i.deleted_at is null
          and (i.owner_id = uid or i.visibility = 'shared')) then
    return null;
  end if;
  -- O hábito nunca pode impedir o treino de ser guardado.
  begin
    -- Um dia já marcado fica como está: dois treinos no dia não somam.
    insert into habit_checks (item_id, day, user_id) values (habit, happened, uid)
      on conflict do nothing;
  exception when others then
    raise warning 'mark_workout_habit: %', sqlstate;
  end;
  return null;
end $$;
create trigger workout_logs_habit after insert on workout_logs
  for each row execute function mark_workout_habit();

revoke all on function mark_workout_habit from public, anon, authenticated;
