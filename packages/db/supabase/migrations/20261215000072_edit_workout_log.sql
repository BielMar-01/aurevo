-- Aurevo: editar um treino já terminado (RN-215). Até aqui o treino guardado só podia ser excluído.
-- Agora quem treinou pode trocar a lista de exercícios e séries dele (acrescentar, mudar ou tirar
-- séries, tirar um exercício): o caso comum é um treino guardado sem séries (RN-199) que a pessoa
-- preenche depois, ou um erro de carga.
--
-- O que NÃO muda: o dia, a duração, o nome e a ficha. Assim os dias ativos, as sequências e os
-- totais de tempo continuam como foram. Um treino por tempo não se edita: ele não tem séries.
--
-- A função recebe a lista inteira e a coloca no lugar da anterior; repetir a mesma chamada dá o
-- mesmo resultado, então a fila sem internet pode reenviar. As regras de formato são as mesmas de
-- um treino novo (restrição workout_logs_content_check): 1 a 40 exercícios, até 20 séries cada.

create function edit_workout_log(p_id uuid, p_exercises jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := require_user(); n int;
begin
  update workout_logs set exercises = p_exercises
   where id = p_id and owner_id = uid and timer is null;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function edit_workout_log from public, anon;
grant execute on function edit_workout_log to authenticated;
