-- Fase 3 — Avisos da conexão. Nenhum aviso leva o texto de uma resposta, um voto ou uma curtida.

alter table public.notification_prefs
  add column daily_question boolean not null default true,
  add column question_time time not null default '20:00',
  add column question_answered boolean not null default true,
  add column poll_created boolean not null default true,
  add column poll_closed boolean not null default true,
  add column idea_match boolean not null default true,
  add column plan_scheduled boolean not null default true,
  add column note_new boolean not null default true;

grant update (daily_question, question_time, question_answered, poll_created, poll_closed, idea_match,
  plan_scheduled, note_new) on public.notification_prefs to authenticated;

alter table public.notification_outbox drop constraint notification_outbox_type_check;
alter table public.notification_outbox add constraint notification_outbox_type_check
  check (type in ('task_assigned', 'task_completed', 'task_nudge', 'event_reminder', 'important_date', 'milestone',
    'daily_question', 'question_answered', 'poll_created', 'poll_closed', 'idea_match', 'plan_scheduled', 'note_new'));

create or replace function app.notify(p_user uuid, p_type text, p_data jsonb, p_url text, p_dedupe text default null)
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
    when 'daily_question' then v_prefs.daily_question
    when 'question_answered' then v_prefs.question_answered
    when 'poll_created' then v_prefs.poll_created
    when 'poll_closed' then v_prefs.poll_closed
    when 'idea_match' then v_prefs.idea_match
    when 'plan_scheduled' then v_prefs.plan_scheduled
    when 'note_new' then v_prefs.note_new
    else false
  end;
  if not v_on then
    return;
  end if;
  insert into public.notification_outbox (user_id, type, data, url, dedupe_key)
  values (p_user, p_type, p_data, p_url, p_dedupe)
  on conflict (dedupe_key) do nothing;
end $$;

-- Avisa os outros membros do casal (o par), com o nome de quem fez.
create function app.notify_partner(p_couple uuid, p_type text, p_data jsonb, p_url text, p_dedupe text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_name text;
  v_other uuid;
begin
  if v_actor is null then
    return;
  end if;
  select p.name into v_name from public.profiles p where p.id = v_actor;
  for v_other in
    select m.user_id from public.couple_members m
    where m.couple_id = p_couple and m.left_at is null and m.user_id <> v_actor
  loop
    perform app.notify(v_other, p_type, jsonb_build_object('actor', v_name) || p_data, p_url, p_dedupe || ':' || v_other);
  end loop;
end $$;

revoke execute on function app.notify_partner(uuid, text, jsonb, text, text) from public;

-- "Seu par respondeu": só na primeira resposta do dia; diz se já liberou as duas.
create function app.notify_question_answered() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.notify_partner(new.couple_id, 'question_answered',
    jsonb_build_object('revealed', exists (
      select 1 from public.question_answers a
      where a.couple_id = new.couple_id and a.day = new.day and a.user_id <> new.user_id)),
    '/question', 'question_answered:' || new.id);
  return new;
end $$;

create trigger question_answers_notify after insert on public.question_answers
for each row execute function app.notify_question_answered();

-- Enquete nova (para o par) e votação encerrada (para quem votou antes).
create function app.notify_poll() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform app.notify_partner(new.couple_id, 'poll_created', jsonb_build_object('question', new.question),
      '/poll/' || new.id, 'poll_created:' || new.id);
  elsif old.closed_at is null and new.closed_at is not null then
    perform app.notify(m.user_id, 'poll_closed', jsonb_build_object('question', new.question),
      '/poll/' || new.id, 'poll_closed:' || new.id || ':' || m.user_id)
    from public.couple_members m
    where m.couple_id = new.couple_id and m.left_at is null and m.user_id is distinct from auth.uid();
  end if;
  return new;
end $$;

create trigger polls_notify after insert or update on public.polls
for each row execute function app.notify_poll();

-- Match (para os dois) e plano marcado (para o par).
create function app.notify_plan() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
  r record;
begin
  if tg_op = 'UPDATE' and old.matched_at is null and new.matched_at is not null then
    perform app.notify(m.user_id, 'idea_match', jsonb_build_object('title', new.title),
      '/plan/' || new.id, 'idea_match:' || new.id || ':' || m.user_id)
    from public.couple_members m
    where m.couple_id = new.couple_id and m.left_at is null;
  end if;

  if new.event_id is not null and (tg_op = 'INSERT' or old.event_id is distinct from new.event_id) then
    select * into v_event from public.events e where e.id = new.event_id;
    for r in
      select m.user_id, coalesce(p.timezone, v_event.timezone) as tz, pr.name as actor
      from public.couple_members m
      join public.profiles p on p.id = m.user_id
      left join public.profiles pr on pr.id = auth.uid()
      where m.couple_id = new.couple_id and m.left_at is null and m.user_id is distinct from auth.uid()
    loop
      perform app.notify(r.user_id, 'plan_scheduled',
        jsonb_build_object(
          'actor', r.actor,
          'title', new.title,
          'date', case when v_event.start_time is null then v_event.start_date
                       else (((v_event.start_date + v_event.start_time) at time zone coalesce(v_event.timezone, r.tz)) at time zone r.tz)::date end,
          'time', case when v_event.start_time is null then null
                       else to_char(((v_event.start_date + v_event.start_time) at time zone coalesce(v_event.timezone, r.tz)) at time zone r.tz, 'HH24:MI') end),
        '/plan/' || new.id, 'plan_scheduled:' || new.id || ':' || new.event_id || ':' || r.user_id);
    end loop;
  end if;
  return new;
end $$;

create trigger plans_notify after insert or update on public.plans
for each row execute function app.notify_plan();

-- Recado novo, com um trecho curto (o recado aparece também no widget do par, na Fase 5).
create function app.notify_note() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.notify_partner(new.couple_id, 'note_new',
    jsonb_build_object('preview', case when char_length(new.text) > 120 then left(new.text, 119) || '…' else new.text end),
    '/notes', 'note_new:' || new.id);
  return new;
end $$;

create trigger notes_notify after insert on public.notes
for each row execute function app.notify_note();

-- Pergunta do dia no horário que cada um escolheu (fuso do perfil), para quem ainda não respondeu.
create function app.enqueue_daily_questions(p_now timestamptz default now()) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_from timestamptz := p_now - interval '15 minutes';
  v_count int := 0;
  r record;
  v_local date;
  v_at timestamptz;
  v_day date;
  v_question int;
  v_text text;
begin
  for r in
    select m.user_id, m.couple_id, c.timezone as couple_tz, coalesce(p.timezone, c.timezone) as tz,
           coalesce(p.locale, 'pt-BR') as locale, np.question_time
    from public.couple_members m
    join public.couples c on c.id = m.couple_id and c.archived_at is null
    join public.profiles p on p.id = m.user_id
    join public.notification_prefs np on np.id = m.user_id
    where m.left_at is null and np.all_enabled and np.daily_question and app.couple_has_partner(m.couple_id)
  loop
    -- Hoje e ontem no fuso da pessoa: a janela de 15 minutos pode atravessar a meia-noite.
    foreach v_local in array array[(p_now at time zone r.tz)::date, (p_now at time zone r.tz)::date - 1] loop
      v_at := (v_local + r.question_time) at time zone r.tz;
      continue when v_at <= v_from or v_at > p_now;
      v_day := (v_at at time zone r.couple_tz)::date;
      continue when exists (
        select 1 from public.question_answers a where a.couple_id = r.couple_id and a.user_id = r.user_id and a.day = v_day
      );
      v_question := app.question_for_day(r.couple_id, v_day);
      select coalesce(q.texts->>r.locale, q.texts->>'pt-BR') into v_text from public.questions q where q.id = v_question;
      perform app.notify(r.user_id, 'daily_question', jsonb_build_object('question', v_text), '/question',
        'daily_question:' || r.user_id || ':' || v_day);
      v_count := v_count + 1;
    end loop;
  end loop;
  return v_count;
end $$;

-- O agendamento (supabase/sql/agendar-avisos.sql) continua chamando app.enqueue_due_reminders():
-- os lembretes da Fase 2 e, agora, a pergunta do dia.
alter function app.enqueue_due_reminders(timestamptz) rename to enqueue_event_reminders;

create function app.enqueue_due_reminders(p_now timestamptz default now()) returns int
language sql security definer set search_path = '' as $$
  select app.enqueue_event_reminders(p_now) + app.enqueue_daily_questions(p_now)
$$;

revoke execute on function app.enqueue_daily_questions(timestamptz), app.enqueue_due_reminders(timestamptz)
  from public, anon, authenticated;
