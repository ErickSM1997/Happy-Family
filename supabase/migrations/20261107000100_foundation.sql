-- Fase 1 — Fundação: pessoas, espaço do casal, convite e consentimento.
--
-- Regras de acesso valem no servidor:
--   * RLS ligada em todas as tabelas e privilégios mínimos por coluna;
--   * tudo o que muda quem está no casal passa por funções (RPC) com as regras de negócio;
--   * anon (sem sessão) não lê nada.
-- Erros de regra de negócio usam o código como mensagem (ex.: raise exception 'invalid_date').

create schema if not exists app;
grant usage on schema app to authenticated, service_role;
alter default privileges in schema app revoke execute on functions from public;

-- ============================================================================
-- Configuração do servidor (uma linha só)
-- ============================================================================

create table public.app_config (
  id boolean primary key default true check (id),
  terms_version text not null,
  privacy_version text not null,
  invite_ttl_days integer not null default 7 check (invite_ttl_days between 1 and 30),
  invite_max_failed_per_hour integer not null default 10 check (invite_max_failed_per_hour > 0),
  updated_at timestamptz not null default now()
);

insert into public.app_config (terms_version, privacy_version) values ('2026-11-07', '2026-11-07');

-- ============================================================================
-- Funções de apoio
-- ============================================================================

create function app.is_valid_timezone(p_timezone text) returns boolean
language plpgsql stable set search_path = '' as $$
begin
  if p_timezone is null then
    return false;
  end if;
  perform now() at time zone p_timezone;
  return true;
exception when invalid_parameter_value then
  return false;
end $$;

-- Data de hoje no fuso informado (o "hoje" do casal, não o do servidor).
create function app.local_today(p_timezone text) returns date
language plpgsql stable set search_path = '' as $$
begin
  if not app.is_valid_timezone(p_timezone) then
    raise exception 'invalid_timezone';
  end if;
  return (now() at time zone p_timezone)::date;
end $$;

-- ============================================================================
-- Pessoas
-- ============================================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text check (name is null or char_length(name) between 1 and 40),
  -- Foto no armazenamento privado, sempre dentro da pasta da própria pessoa.
  photo_path text check (photo_path is null or photo_path like id::text || '/%'),
  pronoun text check (pronoun in ('she', 'he', 'they', 'none')),
  birthday date check (birthday is null or birthday >= date '1900-01-01'),
  locale text not null default 'pt-BR' check (locale in ('pt-BR', 'es', 'en')),
  timezone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function app.normalize_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.name := nullif(btrim(new.name), '');
  if new.birthday is not null and new.birthday > current_date + 1 then
    raise exception 'invalid_date';
  end if;
  if not app.is_valid_timezone(new.timezone) then
    raise exception 'invalid_timezone';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_normalize before insert or update on public.profiles
for each row execute function app.normalize_profile();

-- Toda conta nova ganha um perfil, com idioma e fuso informados no cadastro.
create function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_locale text := new.raw_user_meta_data ->> 'locale';
  v_timezone text := new.raw_user_meta_data ->> 'timezone';
begin
  if v_locale is null or v_locale not in ('pt-BR', 'es', 'en') then
    v_locale := 'pt-BR';
  end if;
  if not app.is_valid_timezone(v_timezone) then
    v_timezone := 'America/Sao_Paulo';
  end if;
  insert into public.profiles (id, locale, timezone, name)
  values (new.id, v_locale, v_timezone, left(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), 40))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function app.handle_new_user();

-- ============================================================================
-- Espaço do casal
-- ============================================================================

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  started_on date not null check (started_on >= date '1900-01-01'),
  timezone text not null,
  created_by uuid references auth.users (id) on delete set null,
  -- Calculado pelo servidor a partir das assinaturas (Fase 6). Ninguém edita pelo app.
  premium_until timestamptz,
  -- Espaço solo arquivado quando a pessoa entra no espaço do par.
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function app.validate_couple() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.started_on is null
    or new.started_on < date '1900-01-01'
    or new.started_on > app.local_today(new.timezone) then
    raise exception 'invalid_date';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger couples_validate before insert or update on public.couples
for each row execute function app.validate_couple();

create table public.couple_members (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  slot smallint not null check (slot in (1, 2)),
  joined_at timestamptz not null default now(),
  left_at timestamptz
);

-- Cada pessoa em no máximo um espaço ativo; cada espaço com no máximo uma pessoa por lugar (1 e 2).
create unique index couple_members_one_active_space on public.couple_members (user_id) where left_at is null;
create unique index couple_members_one_active_slot on public.couple_members (couple_id, slot) where left_at is null;
create index couple_members_by_couple on public.couple_members (couple_id);

-- ============================================================================
-- Convites
-- ============================================================================

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz
);

create index invites_by_couple on public.invites (couple_id);

-- Tentativas de aceitar convite, para barrar quem tenta adivinhar códigos.
create table public.invite_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  succeeded boolean not null,
  attempted_at timestamptz not null default now()
);

create index invite_attempts_recent on public.invite_attempts (user_id, attempted_at desc);

-- ============================================================================
-- Consentimento (termos, privacidade e 18+)
-- ============================================================================

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  age_confirmed boolean not null check (age_confirmed),
  accepted_at timestamptz not null default now()
);

create index consents_by_user on public.consents (user_id, accepted_at desc);

-- ============================================================================
-- Quem é quem (usadas nas regras de acesso)
-- ============================================================================

create function app.current_couple_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.couple_id
  from public.couple_members m
  where m.user_id = auth.uid() and m.left_at is null
$$;

create function app.is_partner(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.couple_members mine
    join public.couple_members theirs on theirs.couple_id = mine.couple_id
    where mine.user_id = auth.uid()
      and mine.left_at is null
      and theirs.user_id = p_user
      and theirs.left_at is null
      and theirs.user_id <> mine.user_id
  )
$$;

create function app.has_current_consent(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.consents c
    cross join public.app_config cfg
    where c.user_id = p_user
      and c.terms_version = cfg.terms_version
      and c.privacy_version = cfg.privacy_version
  )
$$;

-- Código curto de convite: 6 caracteres sem os que se confundem (0/O, 1/I/L).
create function app.generate_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  v_alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_code text := '';
  v_bytes bytea;
  v_byte integer;
begin
  while char_length(v_code) < 6 loop
    v_bytes := extensions.gen_random_bytes(12);
    for i in 0 .. 11 loop
      v_byte := get_byte(v_bytes, i);
      -- 248 = 31 × 8: descarta o resto para não favorecer nenhum caractere.
      if v_byte < 248 then
        v_code := v_code || substr(v_alphabet, (v_byte % 31) + 1, 1);
        exit when char_length(v_code) = 6;
      end if;
    end loop;
  end loop;
  return v_code;
end $$;

-- Leva para o espaço do casal o que a pessoa criou no modo solo.
-- Ponto único: cada fase acrescenta aqui as suas tabelas, por exemplo
--   update public.tasks set couple_id = p_to where couple_id = p_from;
create function app.merge_space(p_from uuid, p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_from is null or p_to is null or p_from = p_to then
    return;
  end if;
end $$;

-- ============================================================================
-- Funções chamadas pelo app (RPC)
-- ============================================================================

-- Tudo o que o app precisa para decidir a tela inicial, numa chamada só.
create function public.get_bootstrap() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_cfg public.app_config;
  v_member public.couple_members;
  v_couple public.couples;
  v_profile jsonb;
  v_partner jsonb;
  v_invite jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_cfg from public.app_config;

  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'photo_path', p.photo_path, 'pronoun', p.pronoun,
    'birthday', p.birthday, 'locale', p.locale, 'timezone', p.timezone
  ) into v_profile
  from public.profiles p where p.id = v_uid;

  select * into v_member from public.couple_members m where m.user_id = v_uid and m.left_at is null;
  if v_member.id is not null then
    select * into v_couple from public.couples c where c.id = v_member.couple_id;

    select jsonb_build_object(
      'id', p.id, 'name', p.name, 'photo_path', p.photo_path, 'pronoun', p.pronoun,
      'birthday', p.birthday, 'timezone', p.timezone, 'slot', m.slot
    ) into v_partner
    from public.couple_members m
    join public.profiles p on p.id = m.user_id
    where m.couple_id = v_couple.id and m.left_at is null and m.user_id <> v_uid;

    if v_partner is null then
      select jsonb_build_object('code', i.code, 'expires_at', i.expires_at) into v_invite
      from public.invites i
      where i.couple_id = v_couple.id
        and i.used_at is null and i.revoked_at is null and i.expires_at > now()
      order by i.created_at desc
      limit 1;
    end if;
  end if;

  return jsonb_build_object(
    'user_id', v_uid,
    'profile', v_profile,
    'consent', jsonb_build_object(
      'needed', not app.has_current_consent(v_uid),
      'terms_version', v_cfg.terms_version,
      'privacy_version', v_cfg.privacy_version
    ),
    'couple', case when v_couple.id is null then null else jsonb_build_object(
      'id', v_couple.id,
      'started_on', v_couple.started_on,
      'timezone', v_couple.timezone,
      'my_slot', v_member.slot,
      'premium', coalesce(v_couple.premium_until > now(), false)
    ) end,
    'partner', v_partner,
    'invite', v_invite
  );
end $$;

create function public.accept_consent(p_terms_version text, p_privacy_version text, p_age_confirmed boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_cfg public.app_config;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_cfg from public.app_config;
  if not coalesce(p_age_confirmed, false)
    or p_terms_version is distinct from v_cfg.terms_version
    or p_privacy_version is distinct from v_cfg.privacy_version then
    raise exception 'consent_required';
  end if;
  insert into public.consents (user_id, terms_version, privacy_version, age_confirmed)
  values (auth.uid(), p_terms_version, p_privacy_version, true);
end $$;

-- Cria o espaço (modo solo, lugar 1). Se a pessoa já tem um espaço, devolve o mesmo.
create function public.create_space(p_started_on date, p_timezone text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_couple uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not app.has_current_consent(v_uid) then
    raise exception 'consent_required';
  end if;

  select m.couple_id into v_couple from public.couple_members m where m.user_id = v_uid and m.left_at is null;
  if v_couple is not null then
    return v_couple;
  end if;

  if p_started_on is null or p_started_on < date '1900-01-01' or p_started_on > app.local_today(p_timezone) then
    raise exception 'invalid_date';
  end if;

  begin
    insert into public.couples (started_on, timezone, created_by)
    values (p_started_on, p_timezone, v_uid)
    returning id into v_couple;
    insert into public.couple_members (couple_id, user_id, slot) values (v_couple, v_uid, 1);
  exception when unique_violation then
    -- Duas chamadas ao mesmo tempo: fica o espaço que chegou primeiro.
    select m.couple_id into v_couple from public.couple_members m where m.user_id = v_uid and m.left_at is null;
  end;
  return v_couple;
end $$;

-- Novo convite do espaço: código de uso único que vence em alguns dias. O anterior deixa de valer.
create function public.create_invite() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_couple uuid;
  v_members integer;
  v_ttl integer;
  v_code text;
  v_expires timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not app.has_current_consent(v_uid) then
    raise exception 'consent_required';
  end if;

  select m.couple_id into v_couple from public.couple_members m where m.user_id = v_uid and m.left_at is null;
  if v_couple is null then
    raise exception 'no_space';
  end if;

  perform 1 from public.couples c where c.id = v_couple for update;
  select count(*) into v_members from public.couple_members m where m.couple_id = v_couple and m.left_at is null;
  if v_members >= 2 then
    raise exception 'couple_full';
  end if;

  update public.invites i set revoked_at = now()
  where i.couple_id = v_couple and i.used_at is null and i.revoked_at is null;

  select invite_ttl_days into v_ttl from public.app_config;
  v_expires := now() + make_interval(days => v_ttl);

  loop
    v_code := app.generate_invite_code();
    begin
      insert into public.invites (couple_id, created_by, code, expires_at) values (v_couple, v_uid, v_code, v_expires);
      exit;
    exception when unique_violation then
      -- Código repetido (raro): sorteia outro.
    end;
  end loop;

  return jsonb_build_object('code', v_code, 'expires_at', v_expires);
end $$;

-- Aceita um convite. Devolve { ok: true, couple_id, partner_name } ou { ok: false, error }.
-- Não lança erro nas recusas para que a tentativa fique registrada (limite contra adivinhação).
create function public.accept_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_cfg public.app_config;
  v_invite public.invites;
  v_mine public.couple_members;
  v_count integer;
  v_slot smallint;
  v_error text;
  v_partner_name text;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not app.has_current_consent(v_uid) then
    return jsonb_build_object('ok', false, 'error', 'consent_required');
  end if;

  select * into v_cfg from public.app_config;
  select count(*) into v_count
  from public.invite_attempts a
  where a.user_id = v_uid and not a.succeeded and a.attempted_at > now() - interval '1 hour';
  if v_count >= v_cfg.invite_max_failed_per_hour then
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
  end if;

  -- Trava o convite: quem chegar depois espera e vê o convite já usado.
  select * into v_invite from public.invites i where i.code = v_code for update;
  if v_invite.id is null then
    v_error := 'invite_not_found';
  elsif v_invite.created_by = v_uid then
    v_error := 'own_invite';
  elsif v_invite.used_at is not null then
    v_error := 'invite_used';
  elsif v_invite.revoked_at is not null then
    v_error := 'invite_revoked';
  elsif v_invite.expires_at <= now() then
    v_error := 'invite_expired';
  end if;

  if v_error is null then
    select * into v_mine from public.couple_members m where m.user_id = v_uid and m.left_at is null for update;
    if v_mine.id is not null then
      if v_mine.couple_id = v_invite.couple_id then
        v_error := 'own_invite';
      else
        select count(*) into v_count from public.couple_members m where m.couple_id = v_mine.couple_id and m.left_at is null;
        if v_count >= 2 then
          v_error := 'already_paired';
        end if;
      end if;
    end if;
  end if;

  if v_error is null then
    perform 1 from public.couples c where c.id = v_invite.couple_id for update;
    select count(*) into v_count from public.couple_members m where m.couple_id = v_invite.couple_id and m.left_at is null;
    if v_count >= 2 then
      v_error := 'couple_full';
    end if;
  end if;

  if v_error is not null then
    insert into public.invite_attempts (user_id, succeeded) values (v_uid, false);
    return jsonb_build_object('ok', false, 'error', v_error);
  end if;

  -- Sai do espaço solo: o que foi criado nele vai para o casal e o espaço é arquivado.
  if v_mine.id is not null then
    perform app.merge_space(v_mine.couple_id, v_invite.couple_id);
    update public.couple_members m set left_at = now() where m.id = v_mine.id;
    update public.couples c set archived_at = now() where c.id = v_mine.couple_id;
    update public.invites i set revoked_at = now()
    where i.couple_id = v_mine.couple_id and i.used_at is null and i.revoked_at is null;
  end if;

  select case when exists (
    select 1 from public.couple_members m where m.couple_id = v_invite.couple_id and m.left_at is null and m.slot = 1
  ) then 2 else 1 end into v_slot;

  insert into public.couple_members (couple_id, user_id, slot) values (v_invite.couple_id, v_uid, v_slot);
  update public.invites i set used_at = now(), used_by = v_uid where i.id = v_invite.id;
  insert into public.invite_attempts (user_id, succeeded) values (v_uid, true);

  select p.name into v_partner_name from public.profiles p where p.id = v_invite.created_by;
  return jsonb_build_object('ok', true, 'couple_id', v_invite.couple_id, 'partner_name', v_partner_name);
end $$;

-- ============================================================================
-- Privilégios: o mínimo necessário, por coluna quando dá
-- ============================================================================

revoke all on public.app_config, public.profiles, public.couples, public.couple_members,
  public.invites, public.invite_attempts, public.consents from anon, authenticated;
revoke all on sequence public.invite_attempts_id_seq from anon, authenticated;

grant select on public.app_config, public.profiles, public.couples, public.couple_members,
  public.invites, public.consents to authenticated;
grant update (name, photo_path, pronoun, birthday, locale, timezone) on public.profiles to authenticated;
grant update (started_on, timezone) on public.couples to authenticated;

revoke execute on all functions in schema app from public, anon, authenticated;
grant execute on function app.current_couple_id(), app.is_partner(uuid), app.is_valid_timezone(text),
  app.local_today(text) to authenticated;

revoke execute on function public.get_bootstrap(), public.accept_consent(text, text, boolean),
  public.create_space(date, text), public.create_invite(), public.accept_invite(text) from public, anon;
grant execute on function public.get_bootstrap(), public.accept_consent(text, text, boolean),
  public.create_space(date, text), public.create_invite(), public.accept_invite(text) to authenticated;

-- ============================================================================
-- Regras de acesso (RLS)
-- ============================================================================

alter table public.app_config enable row level security;
alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.invites enable row level security;
alter table public.invite_attempts enable row level security;
alter table public.consents enable row level security;

create policy "app_config: quem entrou lê" on public.app_config
  for select to authenticated using (true);

create policy "profiles: lê o próprio e o do par" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or app.is_partner(id));
create policy "profiles: edita o próprio" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "couples: membros leem" on public.couples
  for select to authenticated using (id = (select app.current_couple_id()));
create policy "couples: membros editam" on public.couples
  for update to authenticated
  using (id = (select app.current_couple_id()) and archived_at is null)
  with check (id = (select app.current_couple_id()));

create policy "couple_members: o mesmo casal lê" on public.couple_members
  for select to authenticated using (couple_id = (select app.current_couple_id()));

create policy "invites: só quem criou lê" on public.invites
  for select to authenticated using (created_by = (select auth.uid()));

create policy "consents: só o próprio lê" on public.consents
  for select to authenticated using (user_id = (select auth.uid()));

-- invite_attempts: sem políticas. Só o servidor lê e escreve.
