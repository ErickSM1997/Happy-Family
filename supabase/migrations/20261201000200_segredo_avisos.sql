-- O segredo do envio de avisos fica só no Vault do banco: a Edge Function o lê com a chave de serviço
-- (ninguém precisa copiar a senha para os segredos da função). PUSH_DISPATCH_SECRET continua valendo
-- se for definido. Onde não há Vault (réplica local), devolve nulo.
create function public.push_dispatch_secret() returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_secret text;
begin
  if not exists (select 1 from pg_namespace where nspname = 'vault') then
    return null;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_secret using 'push_dispatch_secret';
  return v_secret;
end $$;

revoke execute on function public.push_dispatch_secret() from public, anon, authenticated;
grant execute on function public.push_dispatch_secret() to service_role;
