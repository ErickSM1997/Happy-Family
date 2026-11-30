-- Fase 3 — Fotos das histórias no armazenamento privado (Supabase Storage), lidas por links assinados.
-- Enviar: só na pasta do próprio casal (<id do casal>/<id da história>/<id da foto>.jpg).
-- Ler: quem vê a linha da foto em story_photos (então a foto continua visível depois de juntar os
-- espaços, mesmo com o caminho do espaço antigo) e quem enviou. Ninguém troca nem apaga pelo app.

create function app.can_read_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.story_photos p
    where p.storage_path = p_name and p.couple_id = app.current_couple_id()
  )
$$;

revoke execute on function app.can_read_photo(text) from public, anon;
grant execute on function app.can_read_photo(text) to authenticated;

do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'Storage ausente: bucket photos não criado.';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
  on conflict (id) do update
    set public = false,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  execute $p$
    create policy "photos: o casal da foto lê" on storage.objects
      for select to authenticated
      using (bucket_id = 'photos' and (app.can_read_photo(name) or owner = (select auth.uid())))
  $p$;
  execute $p$
    create policy "photos: envio na pasta do próprio casal" on storage.objects
      for insert to authenticated
      with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select app.current_couple_id())::text)
  $p$;
end $$;
