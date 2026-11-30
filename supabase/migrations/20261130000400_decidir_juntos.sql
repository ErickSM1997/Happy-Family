-- Fase 3 — Decidir juntos: enquete "isto ou aquilo" com voto secreto.
--
-- O voto é só de quem votou (poll_votes). A enquete (polls) mostra ao casal quem já votou, sem o
-- voto; quando os dois votaram, um gatilho publica os dois votos e fecha a enquete. Com votos
-- diferentes, draw_poll sorteia no servidor uma vez, e os dois veem o mesmo resultado.

create function app.couple_has_partner(p_couple uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.couple_members m where m.couple_id = p_couple and m.left_at is null) = 2
$$;

revoke execute on function app.couple_has_partner(uuid) from public;

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  question text not null check (char_length(btrim(question)) between 1 and 120),
  -- Só o servidor escreve daqui para baixo.
  voted_1_at timestamptz,
  voted_2_at timestamptz,
  vote_1_option uuid,
  vote_2_option uuid,
  closed_at timestamptz,
  drawn_option_id uuid,
  drawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  position smallint not null check (position between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index poll_options_poll on public.poll_options (poll_id);

create table public.poll_votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  option_id uuid not null references public.poll_options (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (poll_id, user_id)
);

-- ============================================================================
-- Gatilhos
-- ============================================================================

create function app.validate_poll() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if not app.couple_has_partner(new.couple_id) then
      raise exception 'polls_need_partner';
    end if;
    -- O resultado nunca vem do aparelho.
    new.voted_1_at := null;
    new.voted_2_at := null;
    new.vote_1_option := null;
    new.vote_2_option := null;
    new.closed_at := null;
    new.drawn_option_id := null;
    new.drawn_at := null;
  end if;
  new.question := btrim(new.question);
  return new;
end $$;

create trigger polls_defaults before insert or update on public.polls
for each row execute function app.content_defaults();
create trigger polls_validate before insert on public.polls
for each row execute function app.validate_poll();

create function app.validate_poll_option() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_poll public.polls;
begin
  select * into v_poll from public.polls p where p.id = new.poll_id for update;
  if v_poll.id is null or v_poll.couple_id <> new.couple_id then
    raise exception 'poll_not_found';
  end if;
  if exists (select 1 from public.poll_votes v where v.poll_id = new.poll_id) then
    raise exception 'poll_locked';
  end if;
  if (select count(*) from public.poll_options o where o.poll_id = new.poll_id) >= 4 then
    raise exception 'poll_too_many_options';
  end if;
  new.label := btrim(new.label);
  return new;
end $$;

create trigger poll_options_defaults before insert on public.poll_options
for each row execute function app.content_defaults();
create trigger poll_options_validate before insert on public.poll_options
for each row execute function app.validate_poll_option();

create function app.validate_poll_vote() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_poll public.polls;
begin
  if tg_op = 'INSERT' then
    new.user_id := coalesce(auth.uid(), new.user_id);
    new.created_at := now();
    if new.couple_id is distinct from app.current_couple_id() then
      raise exception using errcode = 'insufficient_privilege', message = 'not_your_couple';
    end if;
  end if;
  -- Trava a enquete: votos ao mesmo tempo fecham uma vez só.
  select * into v_poll from public.polls p
  where p.id = new.poll_id and p.couple_id = new.couple_id and p.deleted_at is null
  for update;
  if v_poll.id is null then
    raise exception 'poll_not_found';
  end if;
  if not app.couple_has_partner(new.couple_id) then
    raise exception 'polls_need_partner';
  end if;
  if v_poll.closed_at is not null then
    raise exception 'poll_closed';
  end if;
  if (select count(*) from public.poll_options o where o.poll_id = new.poll_id) < 2 then
    raise exception 'poll_needs_options';
  end if;
  if not exists (select 1 from public.poll_options o where o.id = new.option_id and o.poll_id = new.poll_id) then
    raise exception 'poll_option_mismatch';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger poll_votes_validate before insert or update on public.poll_votes
for each row execute function app.validate_poll_vote();

-- Marca quem votou e, com os dois votos, publica o resultado e fecha a enquete.
create function app.sync_poll() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_slot smallint;
  v_poll public.polls;
begin
  select m.slot into v_slot from public.couple_members m
  where m.couple_id = new.couple_id and m.user_id = new.user_id and m.left_at is null;
  if v_slot is null then
    return new;
  end if;

  update public.polls p
  set voted_1_at = case when v_slot = 1 then coalesce(p.voted_1_at, now()) else p.voted_1_at end,
      voted_2_at = case when v_slot = 2 then coalesce(p.voted_2_at, now()) else p.voted_2_at end,
      updated_at = now()
  where p.id = new.poll_id
  returning * into v_poll;

  if v_poll.voted_1_at is not null and v_poll.voted_2_at is not null and v_poll.closed_at is null then
    update public.polls p
    set vote_1_option = (
          select v.option_id from public.poll_votes v
          join public.couple_members m on m.couple_id = v.couple_id and m.user_id = v.user_id and m.left_at is null
          where v.poll_id = p.id and m.slot = 1),
        vote_2_option = (
          select v.option_id from public.poll_votes v
          join public.couple_members m on m.couple_id = v.couple_id and m.user_id = v.user_id and m.left_at is null
          where v.poll_id = p.id and m.slot = 2),
        closed_at = now(),
        updated_at = now()
    where p.id = new.poll_id;
  end if;
  return new;
end $$;

create trigger poll_votes_sync after insert or update on public.poll_votes
for each row execute function app.sync_poll();

-- Sorteio no servidor, uma vez por enquete: quem chama depois recebe o mesmo resultado.
create function public.draw_poll(p_poll uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_poll public.polls;
  v_drawn uuid;
begin
  select * into v_poll from public.polls p
  where p.id = p_poll and p.couple_id = app.current_couple_id() and p.deleted_at is null
  for update;
  if v_poll.id is null then
    raise exception 'poll_not_found';
  end if;
  if v_poll.closed_at is null then
    raise exception 'poll_open';
  end if;
  if v_poll.drawn_option_id is not null then
    return v_poll.drawn_option_id;
  end if;
  if v_poll.vote_1_option = v_poll.vote_2_option then
    raise exception 'poll_no_tie';
  end if;
  v_drawn := case when random() < 0.5 then v_poll.vote_1_option else v_poll.vote_2_option end;
  update public.polls set drawn_option_id = v_drawn, drawn_at = now(), updated_at = now() where id = p_poll;
  return v_drawn;
end $$;

revoke execute on function public.draw_poll(uuid) from public, anon;
grant execute on function public.draw_poll(uuid) to authenticated;

-- ============================================================================
-- Regras de acesso
-- ============================================================================

alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;

create policy "enquetes: o casal lê" on public.polls
  for select to authenticated using (couple_id = app.current_couple_id());
create policy "enquetes: o casal cria" on public.polls
  for insert to authenticated with check (couple_id = app.current_couple_id());
create policy "enquetes: o casal altera" on public.polls
  for update to authenticated using (couple_id = app.current_couple_id()) with check (couple_id = app.current_couple_id());

create policy "opções: o casal lê" on public.poll_options
  for select to authenticated using (couple_id = app.current_couple_id());
create policy "opções: o casal cria" on public.poll_options
  for insert to authenticated with check (couple_id = app.current_couple_id());

create policy "votos: só quem votou lê" on public.poll_votes
  for select to authenticated using (user_id = auth.uid());
create policy "votos: a pessoa vota no próprio casal" on public.poll_votes
  for insert to authenticated with check (user_id = auth.uid() and couple_id = app.current_couple_id());
create policy "votos: a pessoa troca o próprio" on public.poll_votes
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.polls, public.poll_options, public.poll_votes from anon, authenticated;
grant select, insert on public.polls, public.poll_options, public.poll_votes to authenticated;
grant update (deleted_at, updated_at) on public.polls to authenticated;
grant update (option_id, updated_at) on public.poll_votes to authenticated;
grant select on public.polls, public.poll_options, public.poll_votes to powersync_role;

select app.publish_for_sync('polls', 'poll_options', 'poll_votes');
