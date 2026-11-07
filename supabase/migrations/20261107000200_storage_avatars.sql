-- Fotos de perfil no armazenamento privado (Supabase Storage).
-- Pasta = id da pessoa. Só a própria pessoa envia, troca ou apaga; a pessoa e o par veem
-- (por links assinados, que expiram).
-- O bloco só roda onde o Storage existe (Supabase na nuvem ou CLI oficial); a réplica local
-- deste projeto não tem o serviço de arquivos.

create function app.is_me_or_partner_folder(p_folder text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_folder = auth.uid()::text
    or exists (
      select 1
      from public.couple_members mine
      join public.couple_members theirs on theirs.couple_id = mine.couple_id
      where mine.user_id = auth.uid() and mine.left_at is null
        and theirs.left_at is null
        and theirs.user_id::text = p_folder
    )
$$;

revoke execute on function app.is_me_or_partner_folder(text) from public, anon;
grant execute on function app.is_me_or_partner_folder(text) to authenticated;

do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'Storage ausente: bucket avatars não criado (normal na réplica local).';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
  on conflict (id) do update
    set public = false,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  execute $p$
    create policy "avatars: a pessoa e o par veem" on storage.objects
      for select to authenticated
      using (bucket_id = 'avatars' and app.is_me_or_partner_folder((storage.foldername(name))[1]))
  $p$;
  execute $p$
    create policy "avatars: só a própria pessoa envia" on storage.objects
      for insert to authenticated
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  $p$;
  execute $p$
    create policy "avatars: só a própria pessoa troca" on storage.objects
      for update to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  $p$;
  execute $p$
    create policy "avatars: só a própria pessoa apaga" on storage.objects
      for delete to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  $p$;
end $$;
