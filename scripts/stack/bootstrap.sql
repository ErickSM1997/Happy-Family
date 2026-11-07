-- Réplica local: papéis, esquemas e privilégios que o Supabase já traz no Postgres.
-- Idempotente: roda a cada `npm run stack:start`.

do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticator') then
    create role authenticator login noinherit password 'authenticator-local';
  end if;
  if not exists (select from pg_roles where rolname = 'supabase_auth_admin') then
    create role supabase_auth_admin login noinherit createrole password 'auth-local';
  end if;
end $$;

grant anon, authenticated, service_role to authenticator;

-- Esquema do Auth (as tabelas são criadas pelas migrações do próprio Auth).
create schema if not exists auth authorization supabase_auth_admin;
grant usage on schema auth to anon, authenticated, service_role;
alter role supabase_auth_admin set search_path = auth;

-- Extensões ficam no esquema extensions, como no Supabase.
create schema if not exists extensions;
grant usage on schema extensions to anon, authenticated, service_role;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;

-- Privilégios padrão do Supabase no esquema public: quem protege é a RLS de cada tabela.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

-- Controle das migrações aplicadas (mesmo nome usado pela CLI do Supabase).
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  name text,
  applied_at timestamptz not null default now()
);

-- PowerSync: papel que lê o Postgres por replicação (a migração da Fase 2 cria o papel no Supabase
-- sem senha; aqui a senha é fixa e só vale na réplica local) e dono do banco de armazenamento.
do $$
begin
  if not exists (select from pg_roles where rolname = 'powersync_role') then
    create role powersync_role with login replication bypassrls password 'powersync-local';
  else
    alter role powersync_role with login replication bypassrls password 'powersync-local';
  end if;
  if not exists (select from pg_roles where rolname = 'powersync_storage_user') then
    create role powersync_storage_user with login password 'powersync-storage-local';
  else
    alter role powersync_storage_user with login password 'powersync-storage-local';
  end if;
end $$;
