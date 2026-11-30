-- Fase 3 — Pergunta do dia, com revelação mútua.
--
-- Cada resposta é só de quem escreveu (question_answers: a pessoa lê e edita a própria; o par não
-- lê nem pela API nem pela sincronização). O casal vê daily_questions, que só os gatilhos escrevem:
-- quem já respondeu (sem o texto) e, quando os dois responderam, as duas respostas. Antes disso o
-- texto do par não existe em nenhum lugar que a pessoa possa ler.

-- Hoje e o primeiro dia do casal, no fuso do casal (a pergunta troca à meia-noite desse fuso).
create function app.couple_today(p_couple uuid) returns date
language sql stable security definer set search_path = '' as $$
  select app.local_today(c.timezone) from public.couples c where c.id = p_couple
$$;

create function app.couple_first_day(p_couple uuid) returns date
language sql stable security definer set search_path = '' as $$
  select (c.created_at at time zone c.timezone)::date from public.couples c where c.id = p_couple
$$;

-- Posição (1..p_count) da pergunta do dia: o primeiro dia do casal é a 1, o seguinte a 2, e o
-- banco recomeça depois da última. Mesma conta em src/features/questions/daily.ts (casos em
-- supabase/tests/fixtures/daily-question.json).
create function app.question_index(p_first date, p_day date, p_count int) returns int
language sql immutable set search_path = '' as $$
  select 1 + (((p_day - p_first) % p_count) + p_count) % p_count
$$;

create function app.question_for_day(p_couple uuid, p_day date) returns int
language sql stable security definer set search_path = '' as $$
  select app.question_index(app.couple_first_day(p_couple), p_day, (select count(*)::int from public.questions))
$$;

revoke execute on function app.couple_today(uuid), app.couple_first_day(uuid), app.question_for_day(uuid, date) from public;

create table public.question_answers (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  question_id int not null references public.questions (id),
  text text not null check (char_length(btrim(text)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (couple_id, user_id, day)
);

create table public.daily_questions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  day date not null,
  question_id int not null references public.questions (id),
  -- Por vaga do casal (couple_members.slot): quando cada um respondeu e, depois de revelado, o texto.
  answered_1_at timestamptz,
  answered_2_at timestamptz,
  answer_1 text,
  answer_2 text,
  revealed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (couple_id, day)
);

create function app.validate_question_answer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_today date;
begin
  if tg_op = 'INSERT' then
    new.user_id := coalesce(auth.uid(), new.user_id);
    if new.couple_id is distinct from app.current_couple_id() then
      raise exception using errcode = 'insufficient_privilege', message = 'not_your_couple';
    end if;
    if (select count(*) from public.couple_members m where m.couple_id = new.couple_id and m.left_at is null) < 2 then
      raise exception 'question_needs_partner';
    end if;
    -- Hoje ou ontem: uma resposta escrita offline pouco antes da meia-noite ainda vale.
    v_today := app.couple_today(new.couple_id);
    if new.day is null or new.day not between v_today - 1 and v_today then
      raise exception 'question_day_closed';
    end if;
    if new.question_id is distinct from app.question_for_day(new.couple_id, new.day) then
      raise exception 'question_mismatch';
    end if;
    new.created_at := now();
  end if;
  new.text := btrim(new.text);
  new.updated_at := now();
  return new;
end $$;

create trigger question_answers_validate before insert or update on public.question_answers
for each row execute function app.validate_question_answer();

-- Marca quem respondeu e, com as duas respostas, publica os dois textos para o casal. Editar depois
-- de revelado atualiza o texto publicado; editar antes não publica nada.
create function app.sync_daily_question() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_slot smallint;
  v_row public.daily_questions;
begin
  select m.slot into v_slot from public.couple_members m
  where m.couple_id = new.couple_id and m.user_id = new.user_id and m.left_at is null;
  if v_slot is null then
    return new;
  end if;

  insert into public.daily_questions as d (couple_id, day, question_id, answered_1_at, answered_2_at)
  values (new.couple_id, new.day, new.question_id,
          case when v_slot = 1 then now() end, case when v_slot = 2 then now() end)
  on conflict (couple_id, day) do update
    set answered_1_at = coalesce(d.answered_1_at, excluded.answered_1_at),
        answered_2_at = coalesce(d.answered_2_at, excluded.answered_2_at),
        updated_at = now()
  returning * into v_row;

  if v_row.answered_1_at is not null and v_row.answered_2_at is not null then
    update public.daily_questions d
    set answer_1 = (
          select a.text from public.question_answers a
          join public.couple_members m on m.couple_id = a.couple_id and m.user_id = a.user_id and m.left_at is null
          where a.couple_id = d.couple_id and a.day = d.day and m.slot = 1),
        answer_2 = (
          select a.text from public.question_answers a
          join public.couple_members m on m.couple_id = a.couple_id and m.user_id = a.user_id and m.left_at is null
          where a.couple_id = d.couple_id and a.day = d.day and m.slot = 2),
        revealed_at = coalesce(d.revealed_at, now()),
        updated_at = now()
    where d.id = v_row.id;
  end if;
  return new;
end $$;

create trigger question_answers_sync after insert or update on public.question_answers
for each row execute function app.sync_daily_question();

alter table public.question_answers enable row level security;
alter table public.daily_questions enable row level security;

create policy "respostas: só quem escreveu lê" on public.question_answers
  for select to authenticated using (user_id = auth.uid());
create policy "respostas: a pessoa responde no próprio casal" on public.question_answers
  for insert to authenticated with check (user_id = auth.uid() and couple_id = app.current_couple_id());
create policy "respostas: a pessoa edita a própria" on public.question_answers
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "pergunta do dia: o casal lê" on public.daily_questions
  for select to authenticated using (couple_id = app.current_couple_id());

revoke all on public.question_answers, public.daily_questions from anon, authenticated;
grant select, insert on public.question_answers to authenticated;
grant update (text, updated_at) on public.question_answers to authenticated;
grant select on public.daily_questions to authenticated;
grant select on public.question_answers, public.daily_questions to powersync_role;

select app.publish_for_sync('question_answers', 'daily_questions');

-- O app calcula a pergunta do dia sozinho (offline): precisa do primeiro dia do casal.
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
      'distance_mode', v_couple.distance_mode,
      'created_on', (v_couple.created_at at time zone v_couple.timezone)::date
    ) end,
    'partner', v_partner,
    'invite', v_invite
  );
end $$;
