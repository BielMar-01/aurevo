-- Aurevo: Treinos, terceira entrega. Treinos por tempo (intervalado, rounds, tiros, contínuo,
-- EMOM, AMRAP e por tempo). O registro guarda o modelo usado e o que foi feito, sem exercícios.

-- Um número inteiro no intervalo; ausente só vale quando é opcional.
create function workout_field_ok(p jsonb, p_key text, p_min int, p_max int, p_optional boolean default false)
returns boolean language sql immutable set search_path = public as $$
  select case when p ? p_key then workout_number_ok(p->p_key, p_min, p_max) else p_optional end;
$$;

-- As mesmas regras de packages/core/src/workout-timer.ts (timerRecordSchema). O limite de 6 horas
-- planejadas fica só no app: aqui a duração do registro já é limitada a um dia.
create function workout_timer_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
declare c jsonb; r jsonb; kind text; allowed text[];
begin
  if p is null or jsonb_typeof(p) <> 'object' or p - array['config','result'] <> '{}'::jsonb
     or coalesce(jsonb_typeof(p->'config'), '') <> 'object'
     or coalesce(jsonb_typeof(p->'result'), '') <> 'object' then
    return false;
  end if;
  c := p->'config';
  r := p->'result';
  kind := coalesce(c->>'kind', '');
  allowed := case kind
    when 'interval' then array['kind','prepare_s','work_s','rest_s','rounds']
    when 'rounds' then array['kind','prepare_s','work_s','rest_s','rounds','warn_s']
    when 'sprints' then array['kind','warmup_s','work_s','distance_m','rest_s','rounds','cooldown_s']
    when 'continuous' then array['kind','target_s']
    when 'emom' then array['kind','prepare_s','minutes','note']
    when 'amrap' then array['kind','prepare_s','total_s','note']
    when 'fortime' then array['kind','prepare_s','cap_s','note']
  end;
  if allowed is null or c - allowed <> '{}'::jsonb
     or (c ? 'note' and not workout_text_ok(c->'note', 200)) then
    return false;
  end if;
  if not coalesce(case kind
    when 'interval' then
      workout_field_ok(c,'prepare_s',0,600) and workout_field_ok(c,'work_s',1,3600)
      and workout_field_ok(c,'rest_s',0,3600) and workout_field_ok(c,'rounds',1,100)
    when 'rounds' then
      workout_field_ok(c,'prepare_s',0,600) and workout_field_ok(c,'work_s',10,3600)
      and workout_field_ok(c,'rest_s',0,3600) and workout_field_ok(c,'rounds',1,50)
      and workout_field_ok(c,'warn_s',0,60) and (c->>'warn_s')::numeric < (c->>'work_s')::numeric
    when 'sprints' then
      workout_field_ok(c,'warmup_s',0,3600) and workout_field_ok(c,'rest_s',0,3600)
      and workout_field_ok(c,'rounds',1,100) and workout_field_ok(c,'cooldown_s',0,3600)
      and (c ? 'work_s') <> (c ? 'distance_m')
      and workout_field_ok(c,'work_s',1,3600,true) and workout_field_ok(c,'distance_m',10,100000,true)
    when 'continuous' then workout_field_ok(c,'target_s',60,21600,true)
    when 'emom' then workout_field_ok(c,'prepare_s',0,600) and workout_field_ok(c,'minutes',1,120)
    when 'amrap' then workout_field_ok(c,'prepare_s',0,600) and workout_field_ok(c,'total_s',60,7200)
    when 'fortime' then workout_field_ok(c,'prepare_s',0,600) and workout_field_ok(c,'cap_s',60,7200,true)
  end, false) then
    return false;
  end if;
  if r - array['completed','work_s','rounds','distance_m','splits'] <> '{}'::jsonb
     or coalesce(jsonb_typeof(r->'completed'), '') <> 'boolean'
     or not workout_field_ok(r,'work_s',0,86400)
     or not workout_field_ok(r,'rounds',0,1000)
     or not workout_field_ok(r,'distance_m',1,1000000,true) then
    return false;
  end if;
  if r ? 'splits' then
    if jsonb_typeof(r->'splits') <> 'array' then return false; end if;
    if jsonb_array_length(r->'splits') > 100
       or exists (select 1 from jsonb_array_elements(r->'splits') s where not workout_number_ok(s.value, 0, 86400)) then
      return false;
    end if;
  end if;
  return true;
end $$;

alter table workout_logs add column timer jsonb;
alter table workout_logs drop constraint workout_logs_exercises_check;
-- Séries ou tempo, um dos dois.
alter table workout_logs add constraint workout_logs_content_check check (
  case when timer is null then workout_log_ok(exercises)
       else exercises = '[]'::jsonb and workout_timer_ok(timer) end
);
grant insert (timer) on workout_logs to authenticated;

revoke all on function workout_field_ok, workout_timer_ok from public, anon;
grant execute on function workout_field_ok, workout_timer_ok to authenticated;
