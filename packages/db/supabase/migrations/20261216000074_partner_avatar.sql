-- D1: a foto do perfil passa a aparecer para a outra pessoa do Casal (RN-217).
-- Só o Casal: espaços de grupo e de viagem podem ter gente que quase não se conhece.

-- O caminho da foto de quem divide um Casal ativo com a pessoa que chama. Sem Casal em comum, nada.
create function partner_avatar_path(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select p.avatar_path
    from profiles p
   where p.id = p_user
     and p_user <> (select auth.uid())
     and exists (
       select 1
         from space_members a
         join space_members b on b.space_id = a.space_id
         join spaces s on s.id = a.space_id
        where s.kind = 'couple'
          and a.user_id = (select auth.uid()) and a.left_at is null
          and b.user_id = p_user and b.left_at is null);
$$;
revoke all on function partner_avatar_path(uuid) from public, anon;
grant execute on function partner_avatar_path(uuid) to authenticated;

-- A pasta da foto é "pessoa/arquivo": a política confere o dono da pasta pela mesma função.
-- Não existe no banco dos testes (sem storage).
do $$
begin
  if to_regclass('storage.buckets') is null then return; end if;
  drop policy if exists avatars_read on storage.objects;
  execute $p$create policy avatars_read on storage.objects for select to authenticated
    using (bucket_id = 'avatars' and (
      (storage.foldername(objects.name))[1] = (select auth.uid())::text
      or public.partner_avatar_path(((storage.foldername(objects.name))[1])::uuid) = objects.name))$p$;
end $$;
