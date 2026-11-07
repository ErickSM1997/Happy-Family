-- Fase 2 — Organização: agenda, tarefas, cutucadas, listas e preferências de notificação.
--
-- Todo conteúdo compartilhado tem: id (gerado no aparelho), couple_id, created_by, created_at,
-- updated_at e deleted_at. Ninguém apaga de verdade pelo app (exclusão suave); a limpeza depois
-- de 7 dias é do servidor (Fase 6). O app escreve pelo PostgREST com o token da pessoa, então as
-- regras de acesso (RLS), as permissões por coluna e os gatilhos abaixo valem para tudo o que sobe
-- da fila do PowerSync.

-- ============================================================================
-- Modo à distância: horário em que cada um costuma estar acordado e a chave do casal
-- ============================================================================

alter table public.profiles
  add column awake_from time not null default '08:00',
  add column awake_until time not null default '23:00';
alter table public.couples add column distance_mode boolean not null default false;

grant update (awake_from, awake_until) on public.profiles to authenticated;
grant update (distance_mode) on public.couples to authenticated;

-- ============================================================================
-- Gatilhos comuns
-- ============================================================================

-- Autor e datas definidos pelo servidor: ninguém cria em nome do par nem com data inventada.
create function app.content_defaults() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.created_by := auth.uid();
    end if;
    new.created_at := now();
  end if;
  new.updated_at := now();
  return new;
end $$;

create function app.nudge_defaults() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
  end if;
  new.created_at := now();
  return new;
end $$;

create function app.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create function app.is_member_of(p_couple uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.couple_members m
    where m.couple_id = p_couple and m.user_id = p_user and m.left_at is null
  )
$$;

-- ============================================================================
-- Agenda
-- ============================================================================

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 30),
  color text not null check (color in ('coral', 'amber', 'rose', 'plum', 'sky', 'teal', 'olive', 'slate')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index categories_by_couple on public.categories (couple_id);

-- Datas e horas são do relógio do lugar (timezone de quem criou): "toda segunda às 19h" continua às
-- 19h depois da troca de horário de verão. Dia inteiro = sem hora, e cai no mesmo dia para os dois.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  kind text not null default 'event' check (kind in ('event', 'birthday', 'anniversary', 'trip', 'reunion')),
  start_date date not null,
  start_time time,
  end_date date not null,
  end_time time,
  timezone text not null,
  location text check (location is null or char_length(location) <= 200),
  notes text check (notes is null or char_length(notes) <= 2000),
  category_id uuid references public.categories (id) on delete set null,
  -- De quem é: uma pessoa do casal, ou null = dos dois.
  owner_id uuid references auth.users (id) on delete set null,
  repeat text not null default 'none' check (repeat in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  repeat_interval int not null default 1 check (repeat_interval between 1 and 99),
  -- Dias da semana da repetição semanal: bit 0 = domingo … bit 6 = sábado (0 = o dia do início).
  repeat_weekdays int not null default 0 check (repeat_weekdays between 0 and 127),
  repeat_until date,
  -- Lembretes: 1 = na hora, 2 = 1 hora antes, 4 = 1 dia antes, 8 = 1 semana antes.
  reminders int not null default 0 check (reminders between 0 and 15),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint events_time_pair check ((start_time is null) = (end_time is null)),
  constraint events_end_after_start check (
    end_date > start_date or (end_date = start_date and (end_time is null or end_time >= start_time))
  ),
  constraint events_until_after_start check (repeat_until is null or repeat_until >= start_date)
);
create index events_by_couple on public.events (couple_id);

create function app.validate_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_valid_timezone(new.timezone) then
    raise exception 'invalid_timezone';
  end if;
  if new.owner_id is not null and not app.is_member_of(new.couple_id, new.owner_id) then
    raise exception 'invalid_owner';
  end if;
  if new.category_id is not null and not exists (
    select 1 from public.categories c where c.id = new.category_id and c.couple_id = new.couple_id
  ) then
    raise exception 'invalid_category';
  end if;
  return new;
end $$;

-- ============================================================================
-- Tarefas e cutucadas
-- ============================================================================

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  note text check (note is null or char_length(note) <= 2000),
  -- Responsável: uma pessoa do casal, ou null = os dois.
  assignee_id uuid references auth.users (id) on delete set null,
  due_date date,
  repeat text not null default 'none' check (repeat in ('none', 'daily', 'weekly', 'monthly')),
  repeat_interval int not null default 1 check (repeat_interval between 1 and 99),
  -- Tarefas repetidas: cada vez concluída cria a próxima, com series_id = id da primeira da série.
  series_id uuid,
  done_at timestamptz,
  done_by uuid references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint tasks_repeat_needs_date check (repeat = 'none' or due_date is not null)
);
create index tasks_by_couple on public.tasks (couple_id);
-- Os dois concluem a mesma tarefa repetida ao mesmo tempo: só uma "próxima" entra.
create unique index tasks_series_next on public.tasks (series_id, due_date)
  where series_id is not null and deleted_at is null;

create function app.validate_task() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assignee_id is not null and not app.is_member_of(new.couple_id, new.assignee_id) then
    raise exception 'invalid_assignee';
  end if;
  if new.done_at is null then
    new.done_by := null;
  elsif tg_op = 'INSERT' or old.done_at is null then
    new.done_by := coalesce(auth.uid(), new.done_by);
  else
    new.done_by := old.done_by;
  end if;
  return new;
end $$;

create table public.task_nudges (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  level smallint not null default 1 check (level between 1 and 3),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index task_nudges_by_couple on public.task_nudges (couple_id);
create index task_nudges_by_task on public.task_nudges (task_id, created_at desc);

-- ============================================================================
-- Listas
-- ============================================================================

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  kind text not null default 'custom' check (kind in ('grocery', 'watch', 'places', 'recipes', 'custom')),
  icon text not null default 'list' check (icon ~ '^[a-z0-9-]{1,30}$'),
  -- "Mandar os marcados para o fim" (padrão ligado).
  checked_to_end boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index lists_by_couple on public.lists (couple_id);

create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  list_id uuid not null references public.lists (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  quantity text check (quantity is null or char_length(quantity) <= 30),
  note text check (note is null or char_length(note) <= 500),
  -- Ordem por arrasto: posições fracionárias (inserir entre dois itens não renumera a lista).
  position double precision not null default 0,
  checked_at timestamptz,
  checked_by uuid references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index list_items_by_couple on public.list_items (couple_id);
create index list_items_by_list on public.list_items (list_id);

create function app.validate_list_item() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.lists l where l.id = new.list_id and l.couple_id = new.couple_id) then
    raise exception 'invalid_list';
  end if;
  if new.checked_at is null then
    new.checked_by := null;
  elsif tg_op = 'INSERT' or old.checked_at is null then
    new.checked_by := coalesce(auth.uid(), new.checked_by);
  else
    new.checked_by := old.checked_by;
  end if;
  return new;
end $$;

-- ============================================================================
-- Preferências de notificação (uma chave geral e uma por tipo)
-- ============================================================================

create table public.notification_prefs (
  id uuid primary key references auth.users (id) on delete cascade,
  all_enabled boolean not null default true,
  task_assigned boolean not null default true,
  task_completed boolean not null default true,
  task_nudge boolean not null default true,
  event_reminder boolean not null default true,
  important_date boolean not null default true,
  milestone boolean not null default true,
  updated_at timestamptz not null default now()
);

create function app.create_notification_prefs() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notification_prefs (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;

create trigger profiles_create_notification_prefs after insert on public.profiles
for each row execute function app.create_notification_prefs();

insert into public.notification_prefs (id) select p.id from public.profiles p on conflict (id) do nothing;

-- ============================================================================
-- Gatilhos
-- ============================================================================

create trigger categories_defaults before insert or update on public.categories
for each row execute function app.content_defaults();
create trigger events_defaults before insert or update on public.events
for each row execute function app.content_defaults();
create trigger tasks_defaults before insert or update on public.tasks
for each row execute function app.content_defaults();
create trigger lists_defaults before insert or update on public.lists
for each row execute function app.content_defaults();
create trigger list_items_defaults before insert or update on public.list_items
for each row execute function app.content_defaults();
create trigger task_nudges_defaults before insert on public.task_nudges
for each row execute function app.nudge_defaults();
create trigger notification_prefs_touch before update on public.notification_prefs
for each row execute function app.touch_updated_at();

-- Validações só quando as colunas validadas mudam: levar o conteúdo para outro casal
-- (app.merge_space) muda só o couple_id e não deve esbarrar nelas.
create trigger events_validate before insert or update of owner_id, category_id, timezone on public.events
for each row execute function app.validate_event();
create trigger tasks_validate before insert or update of assignee_id, done_at on public.tasks
for each row execute function app.validate_task();
create trigger list_items_validate before insert or update of list_id, checked_at on public.list_items
for each row execute function app.validate_list_item();

-- ============================================================================
-- Espaço solo → casal: o que cada um criou sozinho vai junto
-- ============================================================================

create or replace function app.merge_space(p_from uuid, p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_from is null or p_to is null or p_from = p_to then
    return;
  end if;
  update public.categories set couple_id = p_to where couple_id = p_from;
  update public.lists set couple_id = p_to where couple_id = p_from;
  update public.events set couple_id = p_to where couple_id = p_from;
  update public.tasks set couple_id = p_to where couple_id = p_from;
  update public.task_nudges set couple_id = p_to where couple_id = p_from;
  update public.list_items set couple_id = p_to where couple_id = p_from;
end $$;

-- ============================================================================
-- Bootstrap: horários acordados e modo à distância
-- ============================================================================

create or replace function public.get_bootstrap() returns jsonb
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
    'birthday', p.birthday, 'locale', p.locale, 'timezone', p.timezone,
    'awake_from', to_char(p.awake_from, 'HH24:MI'), 'awake_until', to_char(p.awake_until, 'HH24:MI')
  ) into v_profile
  from public.profiles p where p.id = v_uid;

  select * into v_member from public.couple_members m where m.user_id = v_uid and m.left_at is null;
  if v_member.id is not null then
    select * into v_couple from public.couples c where c.id = v_member.couple_id;

    select jsonb_build_object(
      'id', p.id, 'name', p.name, 'photo_path', p.photo_path, 'pronoun', p.pronoun,
      'birthday', p.birthday, 'timezone', p.timezone, 'slot', m.slot,
      'awake_from', to_char(p.awake_from, 'HH24:MI'), 'awake_until', to_char(p.awake_until, 'HH24:MI')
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
      'premium', coalesce(v_couple.premium_until > now(), false),
      'distance_mode', v_couple.distance_mode
    ) end,
    'partner', v_partner,
    'invite', v_invite
  );
end $$;

-- ============================================================================
-- Permissões e regras de acesso
-- ============================================================================

revoke all on public.categories, public.events, public.tasks, public.task_nudges, public.lists,
  public.list_items, public.notification_prefs from anon, authenticated;

grant select, insert on public.categories, public.events, public.tasks, public.task_nudges,
  public.lists, public.list_items to authenticated;
grant select on public.notification_prefs to authenticated;

-- Só as colunas que a pessoa edita; couple_id, created_by, created_at e series_id nunca mudam pelo app.
grant update (name, color, deleted_at) on public.categories to authenticated;
grant update (title, kind, start_date, start_time, end_date, end_time, timezone, location, notes,
  category_id, owner_id, repeat, repeat_interval, repeat_weekdays, repeat_until, reminders, deleted_at)
  on public.events to authenticated;
grant update (title, note, assignee_id, due_date, repeat, repeat_interval, done_at, deleted_at)
  on public.tasks to authenticated;
grant update (name, kind, icon, checked_to_end, deleted_at) on public.lists to authenticated;
grant update (title, quantity, note, position, checked_at, deleted_at) on public.list_items to authenticated;
grant update (all_enabled, task_assigned, task_completed, task_nudge, event_reminder, important_date, milestone)
  on public.notification_prefs to authenticated;

revoke execute on function app.content_defaults(), app.nudge_defaults(), app.touch_updated_at(),
  app.is_member_of(uuid, uuid), app.validate_event(), app.validate_task(), app.validate_list_item(),
  app.create_notification_prefs() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['categories', 'events', 'tasks', 'task_nudges', 'lists', 'list_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (couple_id = (select app.current_couple_id()))',
      t || ': o casal lê', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (couple_id = (select app.current_couple_id()))',
      t || ': o casal cria', t);
  end loop;
  -- Cutucadas não se editam; o resto o casal edita (inclusive marcar como excluído).
  foreach t in array array['categories', 'events', 'tasks', 'lists', 'list_items'] loop
    execute format(
      'create policy %I on public.%I for update to authenticated '
      'using (couple_id = (select app.current_couple_id())) with check (couple_id = (select app.current_couple_id()))',
      t || ': o casal edita', t);
  end loop;
end $$;

alter table public.notification_prefs enable row level security;
create policy "notification_prefs: só a própria pessoa lê" on public.notification_prefs
  for select to authenticated using (id = (select auth.uid()));
create policy "notification_prefs: só a própria pessoa edita" on public.notification_prefs
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ============================================================================
-- Sincronização (PowerSync): papel de leitura por replicação e publicação
-- ============================================================================
-- A senha do papel não fica nas migrações: no Supabase, defina com
--   alter role powersync_role with password '<senha forte>';
-- (passo a passo em docs/fases/fase-2.md). Na réplica local, scripts/stack/bootstrap.sql cuida disso.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'powersync_role') then
    create role powersync_role with login replication bypassrls;
  end if;
end $$;

grant usage on schema public to powersync_role;
grant select on public.couple_members, public.categories, public.events, public.tasks, public.task_nudges,
  public.lists, public.list_items, public.notification_prefs to powersync_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'powersync') then
    alter publication powersync set table public.couple_members, public.categories, public.events,
      public.tasks, public.task_nudges, public.lists, public.list_items, public.notification_prefs;
  else
    create publication powersync for table public.couple_members, public.categories, public.events,
      public.tasks, public.task_nudges, public.lists, public.list_items, public.notification_prefs;
  end if;
end $$;
