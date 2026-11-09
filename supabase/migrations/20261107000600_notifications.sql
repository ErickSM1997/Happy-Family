-- Fase 2 — Notificações básicas.
--
-- Os avisos nascem no banco (gatilhos e uma função chamada a cada minuto), entram numa fila
-- (notification_outbox) e uma Edge Function (supabase/functions/push-dispatch) envia pelo Expo Push,
-- no idioma de quem recebe. Cada tipo tem sua chave nas preferências, além da chave geral; a fila só
-- recebe o que a pessoa deixou ligado. Ninguém lê a fila nem os aparelhos pelo app.

-- ============================================================================
-- Aparelhos (token do Expo Push de cada celular)
-- ============================================================================

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  push_token text not null unique check (char_length(push_token) between 10 and 300),
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index devices_by_user on public.devices (user_id);

alter table public.devices enable row level security;
revoke all on public.devices from anon, authenticated;

create function public.register_device(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,200}\]$' then
    raise exception 'invalid_token';
  end if;
  if p_platform not in ('ios', 'android') then
    raise exception 'invalid_platform';
  end if;
  -- O mesmo celular com outra conta: o token passa para quem entrou por último.
  insert into public.devices (user_id, push_token, platform)
  values (auth.uid(), p_token, p_platform)
  on conflict (push_token) do update
    set user_id = excluded.user_id, platform = excluded.platform, last_seen_at = now();
end $$;

create function public.unregister_device(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.devices where push_token = p_token and user_id = auth.uid();
end $$;

revoke execute on function public.register_device(text, text), public.unregister_device(text) from public, anon;
grant execute on function public.register_device(text, text), public.unregister_device(text) to authenticated;

-- ============================================================================
-- Fila de avisos
-- ============================================================================

create table public.notification_outbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('task_assigned', 'task_completed', 'task_nudge', 'event_reminder', 'important_date', 'milestone')),
  data jsonb not null default '{}',
  -- Link profundo aberto ao tocar no aviso.
  url text not null check (url like '/%'),
  -- Lembretes: a mesma ocorrência nunca entra duas vezes.
  dedupe_key text unique,
  created_at timestamptz not null default now(),
  send_after timestamptz not null default now(),
  sent_at timestamptz,
  attempts int not null default 0,
  last_error text
);
create index notification_outbox_pending on public.notification_outbox (send_after) where sent_at is null;

alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from anon, authenticated;

/** Põe um aviso na fila se a pessoa ainda é do casal e deixou a chave geral e a do tipo ligadas. */
create function app.notify(p_user uuid, p_type text, p_data jsonb, p_url text, p_dedupe text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_prefs public.notification_prefs;
  v_on boolean;
begin
  if p_user is null or not exists (select 1 from public.couple_members m where m.user_id = p_user and m.left_at is null) then
    return;
  end if;
  select * into v_prefs from public.notification_prefs p where p.id = p_user;
  if v_prefs.id is null or not v_prefs.all_enabled then
    return;
  end if;
  v_on := case p_type
    when 'task_assigned' then v_prefs.task_assigned
    when 'task_completed' then v_prefs.task_completed
    when 'task_nudge' then v_prefs.task_nudge
    when 'event_reminder' then v_prefs.event_reminder
    when 'important_date' then v_prefs.important_date
    when 'milestone' then v_prefs.milestone
    else false
  end;
  if not v_on then
    return;
  end if;
  insert into public.notification_outbox (user_id, type, data, url, dedupe_key)
  values (p_user, p_type, p_data, p_url, p_dedupe)
  on conflict (dedupe_key) do nothing;
end $$;

-- ============================================================================
-- Tarefas: passada para o par, concluída pelo par, cutucada
-- ============================================================================

create function app.notify_task_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_name text;
  v_other uuid;
begin
  if v_actor is null or new.deleted_at is not null then
    return new;
  end if;
  select p.name into v_name from public.profiles p where p.id = v_actor;

  if new.assignee_id is not null and new.assignee_id <> v_actor
     and new.done_at is null
     and (tg_op = 'INSERT' or old.assignee_id is distinct from new.assignee_id) then
    perform app.notify(new.assignee_id, 'task_assigned',
      jsonb_build_object('title', new.title, 'actor', v_name, 'task_id', new.id), '/task/' || new.id);
  end if;

  if tg_op = 'UPDATE' and old.done_at is null and new.done_at is not null then
    for v_other in
      select m.user_id from public.couple_members m
      where m.couple_id = new.couple_id and m.left_at is null and m.user_id <> v_actor
    loop
      perform app.notify(v_other, 'task_completed',
        jsonb_build_object('title', new.title, 'actor', v_name, 'task_id', new.id), '/task/' || new.id);
    end loop;
  end if;
  return new;
end $$;

create trigger tasks_notify after insert or update on public.tasks
for each row execute function app.notify_task_change();

create function app.notify_nudge() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := coalesce(auth.uid(), new.created_by);
  v_name text;
  v_title text;
  v_other uuid;
begin
  select p.name into v_name from public.profiles p where p.id = v_actor;
  select t.title into v_title from public.tasks t where t.id = new.task_id;
  for v_other in
    select m.user_id from public.couple_members m
    where m.couple_id = new.couple_id and m.left_at is null and m.user_id <> v_actor
  loop
    perform app.notify(v_other, 'task_nudge',
      jsonb_build_object('title', v_title, 'actor', v_name, 'level', new.level, 'task_id', new.task_id),
      '/task/' || new.task_id);
  end loop;
  return new;
end $$;

create trigger task_nudges_notify after insert on public.task_nudges
for each row execute function app.notify_nudge();

-- ============================================================================
-- Lembretes, datas importantes e marcos (chamado a cada minuto)
-- ============================================================================
-- Com hora: no instante do evento (no fuso em que foi marcado) menos o aviso.
-- Dia inteiro e datas do casal: às 9h no fuso de quem recebe (Modo à distância: cada um no seu).
-- Janela de 15 minutos para trás: se uma execução falhar, a próxima pega; dedupe_key evita repetir.

create function app.enqueue_due_reminders(p_now timestamptz default now()) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_from timestamptz := p_now - interval '15 minutes';
  v_day date := (p_now at time zone 'UTC')::date;
  v_count int := 0;
  e public.events;
  r record;
  m record;
  v_occ date;
  v_bit int;
  v_offset text;
  v_gap interval;
  v_start timestamptz;
  v_at timestamptz;
  v_type text;
  v_local date;
  v_years int;
  v_day_number int;
begin
  -- Eventos com lembrete.
  for e in
    select * from public.events ev where ev.deleted_at is null and ev.reminders > 0
  loop
    for v_occ in
      select d from app.occurrence_dates(e.start_date, e.repeat, e.repeat_interval, e.repeat_weekdays, e.repeat_until,
        v_day - 9, v_day + 9) as d
    loop
      for r in
        select m2.user_id, coalesce(p.timezone, 'America/Sao_Paulo') as tz
        from public.couple_members m2
        join public.profiles p on p.id = m2.user_id
        where m2.couple_id = e.couple_id and m2.left_at is null
          and (e.owner_id is null or m2.user_id = e.owner_id)
      loop
        foreach v_bit in array array[1, 2, 4, 8] loop
          continue when (e.reminders & v_bit) = 0;
          v_offset := case v_bit when 1 then 'atTime' when 2 then 'hour' when 4 then 'day' else 'week' end;
          v_gap := case v_bit when 1 then interval '0' when 2 then interval '1 hour' when 4 then interval '1 day' else interval '7 days' end;
          if e.start_time is null then
            v_start := (v_occ + time '09:00') at time zone r.tz;
          else
            v_start := (v_occ + e.start_time) at time zone e.timezone;
          end if;
          v_at := v_start - v_gap;
          continue when v_at <= v_from or v_at > p_now;
          v_type := case when e.kind in ('birthday', 'anniversary') then 'important_date' else 'event_reminder' end;
          perform app.notify(r.user_id, v_type,
            jsonb_build_object(
              'title', e.title, 'kind', e.kind, 'offset', v_offset, 'all_day', e.start_time is null,
              'time', case when e.start_time is null then null else to_char(v_start at time zone r.tz, 'HH24:MI') end,
              'event_id', e.id, 'date', v_occ),
            '/event/' || e.id || '?date=' || v_occ,
            'ev:' || e.id || ':' || v_occ || ':' || v_bit || ':' || r.user_id);
          v_count := v_count + 1;
        end loop;
      end loop;
    end loop;
  end loop;

  -- Aniversário de cada um (do perfil), para o par; e marcos do casal, para os dois. Às 9h de quem recebe.
  for m in
    select me.user_id, coalesce(p.timezone, 'America/Sao_Paulo') as tz, c.id as couple_id, c.started_on
    from public.couple_members me
    join public.profiles p on p.id = me.user_id
    join public.couples c on c.id = me.couple_id
    where me.left_at is null and c.archived_at is null
  loop
    v_local := (p_now at time zone m.tz)::date;
    v_at := (v_local + time '09:00') at time zone m.tz;
    continue when v_at <= v_from or v_at > p_now;

    for r in
      select other.user_id, op.name, op.birthday
      from public.couple_members other
      join public.profiles op on op.id = other.user_id
      where other.couple_id = m.couple_id and other.left_at is null and other.user_id <> m.user_id
        and op.birthday is not null
    loop
      if exists (select 1 from app.occurrence_dates(r.birthday, 'yearly', 1, 0, null, v_local, v_local)) then
        perform app.notify(m.user_id, 'important_date',
          jsonb_build_object('kind', 'birthday', 'name', r.name, 'derived', true),
          '/calendar',
          'bday:' || r.user_id || ':' || v_local || ':' || m.user_id);
      end if;
    end loop;

    v_years := extract(year from v_local)::int - extract(year from m.started_on)::int;
    v_day_number := v_local - m.started_on + 1;
    if v_years >= 1 and (m.started_on + make_interval(years => v_years))::date = v_local then
      perform app.notify(m.user_id, 'milestone', jsonb_build_object('kind', 'years', 'value', v_years), '/home',
        'ms:' || m.couple_id || ':' || v_local || ':' || m.user_id);
    elsif v_day_number in (100, 500) or (v_day_number >= 1000 and v_day_number % 1000 = 0) then
      perform app.notify(m.user_id, 'milestone', jsonb_build_object('kind', 'days', 'value', v_day_number), '/home',
        'ms:' || m.couple_id || ':' || v_local || ':' || m.user_id);
    end if;
  end loop;

  return v_count;
end $$;

-- ============================================================================
-- Envio (Edge Function push-dispatch, com a chave de serviço)
-- ============================================================================

/** Pega até p_limit avisos pendentes (sem disputa entre duas execuções) com o idioma e os aparelhos. */
create function public.claim_notifications(p_limit int default 100)
returns table (id bigint, user_id uuid, type text, data jsonb, url text, locale text, tokens text[])
language sql security definer set search_path = '' as $$
  with picked as (
    select o.id from public.notification_outbox o
    where o.sent_at is null and o.send_after <= now() and o.attempts < 5
    order by o.id
    limit greatest(1, least(p_limit, 500))
    for update skip locked
  ), touched as (
    update public.notification_outbox o set attempts = o.attempts + 1
    from picked where o.id = picked.id
    returning o.id, o.user_id, o.type, o.data, o.url
  )
  select t.id, t.user_id, t.type, t.data, t.url,
    coalesce((select p.locale from public.profiles p where p.id = t.user_id), 'pt-BR'),
    coalesce(array(select d.push_token from public.devices d where d.user_id = t.user_id order by d.last_seen_at desc), '{}')
  from touched t
$$;

create function public.finish_notifications(p_sent bigint[], p_failed bigint[], p_error text default null)
returns void
language sql security definer set search_path = '' as $$
  update public.notification_outbox set sent_at = now(), last_error = null where id = any (p_sent);
  update public.notification_outbox set last_error = left(p_error, 500), send_after = now() + interval '2 minutes'
  where id = any (p_failed);
$$;

create function public.drop_push_tokens(p_tokens text[]) returns void
language sql security definer set search_path = '' as $$
  delete from public.devices where push_token = any (p_tokens);
$$;

revoke execute on function public.claim_notifications(int), public.finish_notifications(bigint[], bigint[], text),
  public.drop_push_tokens(text[]) from public, anon, authenticated;
grant execute on function public.claim_notifications(int), public.finish_notifications(bigint[], bigint[], text),
  public.drop_push_tokens(text[]) to service_role;

revoke execute on function app.notify(uuid, text, jsonb, text, text), app.notify_task_change(), app.notify_nudge(),
  app.enqueue_due_reminders(timestamptz) from public, anon, authenticated;

-- ============================================================================
-- Disparo imediato do envio (só onde existir pg_net e a configuração do Vault)
-- ============================================================================
-- No Supabase: ligue pg_net e pg_cron e rode supabase/sql/agendar-avisos.sql (docs/fases/fase-2.md).
-- Na réplica local não há pg_net: os testes chamam as funções acima direto.

create function app.kick_push_dispatch() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_net')
     or not exists (select 1 from pg_namespace where nspname = 'vault') then
    return;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_url using 'push_dispatch_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1' into v_secret using 'push_dispatch_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3)'
    using v_url, jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'), '{}'::jsonb;
end $$;

create function app.kick_push_dispatch_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.kick_push_dispatch();
  return null;
end $$;

create trigger notification_outbox_kick after insert on public.notification_outbox
for each statement execute function app.kick_push_dispatch_trigger();

revoke execute on function app.kick_push_dispatch(), app.kick_push_dispatch_trigger() from public, anon, authenticated;
