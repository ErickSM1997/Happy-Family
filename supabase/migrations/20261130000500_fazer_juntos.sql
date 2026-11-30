-- Fase 3 — Fazer juntos: ideias de programas, curtidas secretas, match e planos.
--
-- Cada curtida é só de quem curtiu (idea_swipes). Quando os dois curtem a mesma ideia do catálogo,
-- um gatilho cria o plano do casal (plans) com matched_at. Antes disso nada aparece para o par.
-- Agendar um plano cria um evento do tipo 'plan' na agenda e liga ao plano.

alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check
  check (kind in ('event', 'birthday', 'anniversary', 'trip', 'reunion', 'plan'));

create table public.idea_swipes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  idea_id int not null references public.idea_cards (id),
  liked boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (couple_id, user_id, idea_id)
);

create table public.couple_ideas (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  note text check (note is null or char_length(note) <= 500),
  place text not null check (place in ('home', 'talk', 'out', 'full_day')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  idea_id int references public.idea_cards (id),
  couple_idea_id uuid references public.couple_ideas (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  -- Preenchido só pelo servidor, quando o plano nasce de um match.
  matched_at timestamptz,
  event_id uuid references public.events (id) on delete set null,
  done_at timestamptz,
  review text check (review is null or char_length(review) <= 140),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (num_nonnulls(idea_id, couple_idea_id) = 1)
);

-- Um plano em aberto por ideia do catálogo (o match não duplica; depois de feito, dá para repetir).
create unique index plans_open_per_idea on public.plans (couple_id, idea_id)
  where idea_id is not null and deleted_at is null and done_at is null;

-- ============================================================================
-- Gatilhos
-- ============================================================================

create function app.validate_idea_swipe() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := coalesce(auth.uid(), new.user_id);
    new.created_at := now();
    if new.couple_id is distinct from app.current_couple_id() then
      raise exception using errcode = 'insufficient_privilege', message = 'not_your_couple';
    end if;
  end if;
  if not app.couple_has_partner(new.couple_id) then
    raise exception 'ideas_need_partner';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger idea_swipes_validate before insert or update on public.idea_swipes
for each row execute function app.validate_idea_swipe();

-- Os dois curtiram: nasce o plano (ou o plano em aberto da mesma ideia ganha o match).
create function app.match_idea() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_plan uuid;
begin
  if not new.liked then
    return new;
  end if;
  -- Serializa as curtidas da mesma ideia no casal: duas ao mesmo tempo dão um plano só.
  perform pg_advisory_xact_lock(hashtextextended('idea_match:' || new.couple_id::text || ':' || new.idea_id::text, 0));
  if not exists (
    select 1 from public.idea_swipes s
    join public.couple_members m on m.couple_id = s.couple_id and m.user_id = s.user_id and m.left_at is null
    where s.couple_id = new.couple_id and s.idea_id = new.idea_id and s.liked and s.user_id <> new.user_id
  ) then
    return new;
  end if;

  select p.id into v_plan from public.plans p
  where p.couple_id = new.couple_id and p.idea_id = new.idea_id and p.deleted_at is null and p.done_at is null;
  if v_plan is null then
    insert into public.plans (couple_id, idea_id, title)
    select new.couple_id, c.id, c.content->'pt-BR'->>'title' from public.idea_cards c where c.id = new.idea_id
    returning id into v_plan;
  end if;
  update public.plans set matched_at = coalesce(matched_at, now()), updated_at = now() where id = v_plan;
  return new;
end $$;

create trigger idea_swipes_match after insert or update on public.idea_swipes
for each row execute function app.match_idea();

create trigger couple_ideas_defaults before insert or update on public.couple_ideas
for each row execute function app.content_defaults();

create function app.validate_plan() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.couple_id is distinct from app.current_couple_id() then
      raise exception using errcode = 'insufficient_privilege', message = 'not_your_couple';
    end if;
    if not app.couple_has_partner(new.couple_id) then
      raise exception 'ideas_need_partner';
    end if;
    new.matched_at := null;
  end if;
  if new.couple_idea_id is not null and not exists (
    select 1 from public.couple_ideas i where i.id = new.couple_idea_id and i.couple_id = new.couple_id
  ) then
    raise exception 'plan_idea_mismatch';
  end if;
  if new.event_id is not null and new.event_id is distinct from (case when tg_op = 'UPDATE' then old.event_id end)
     and not exists (
       select 1 from public.events e where e.id = new.event_id and e.couple_id = new.couple_id and e.deleted_at is null
     ) then
    raise exception 'plan_event_mismatch';
  end if;
  new.title := btrim(new.title);
  return new;
end $$;

create trigger plans_defaults before insert or update on public.plans
for each row execute function app.content_defaults();
create trigger plans_validate before insert or update on public.plans
for each row execute function app.validate_plan();

-- ============================================================================
-- Regras de acesso
-- ============================================================================

alter table public.idea_swipes enable row level security;
alter table public.couple_ideas enable row level security;
alter table public.plans enable row level security;

create policy "curtidas: só quem curtiu lê" on public.idea_swipes
  for select to authenticated using (user_id = auth.uid());
create policy "curtidas: a pessoa curte no próprio casal" on public.idea_swipes
  for insert to authenticated with check (user_id = auth.uid() and couple_id = app.current_couple_id());
create policy "curtidas: a pessoa muda a própria" on public.idea_swipes
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "ideias do casal: o casal lê" on public.couple_ideas
  for select to authenticated using (couple_id = app.current_couple_id());
create policy "ideias do casal: o casal cria" on public.couple_ideas
  for insert to authenticated with check (couple_id = app.current_couple_id());
create policy "ideias do casal: o casal altera" on public.couple_ideas
  for update to authenticated using (couple_id = app.current_couple_id()) with check (couple_id = app.current_couple_id());

create policy "planos: o casal lê" on public.plans
  for select to authenticated using (couple_id = app.current_couple_id());
create policy "planos: o casal cria" on public.plans
  for insert to authenticated with check (couple_id = app.current_couple_id());
create policy "planos: o casal altera" on public.plans
  for update to authenticated using (couple_id = app.current_couple_id()) with check (couple_id = app.current_couple_id());

revoke all on public.idea_swipes, public.couple_ideas, public.plans from anon, authenticated;
grant select, insert on public.idea_swipes, public.couple_ideas, public.plans to authenticated;
grant update (liked, updated_at) on public.idea_swipes to authenticated;
grant update (title, note, place, deleted_at, updated_at) on public.couple_ideas to authenticated;
grant update (event_id, done_at, review, deleted_at, updated_at) on public.plans to authenticated;
grant select on public.idea_swipes, public.couple_ideas, public.plans to powersync_role;

select app.publish_for_sync('idea_swipes', 'couple_ideas', 'plans');
