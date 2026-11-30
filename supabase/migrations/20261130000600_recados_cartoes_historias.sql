-- Fase 3 — Recados, "o que saber" e nossas histórias.

-- Recados: o casal lê; só quem escreveu altera ou apaga. Precisa do par (é para alguém).
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  text text not null check (char_length(btrim(text)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index notes_couple_created on public.notes (couple_id, created_at desc);

-- "O que saber": um cartão por pessoa (o id é o da própria pessoa), preenchido por ela mesma.
create table public.know_cards (
  id uuid primary key references auth.users (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  clothing_size text check (clothing_size is null or char_length(clothing_size) <= 300),
  shoe_size text check (shoe_size is null or char_length(shoe_size) <= 300),
  ring_size text check (ring_size is null or char_length(ring_size) <= 300),
  coffee_order text check (coffee_order is null or char_length(coffee_order) <= 300),
  favorite_foods text check (favorite_foods is null or char_length(favorite_foods) <= 300),
  food_restrictions text check (food_restrictions is null or char_length(food_restrictions) <= 300),
  flowers text check (flowers is null or char_length(flowers) <= 300),
  dislikes text check (dislikes is null or char_length(dislikes) <= 300),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (id = user_id)
);

-- Histórias: um diário de momentos vividos juntos (o casal lê e escreve; funciona no modo solo).
create table public.stories (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  happened_on date not null check (happened_on >= date '1900-01-01'),
  body text check (body is null or char_length(body) <= 5000),
  place text check (place is null or char_length(place) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.story_photos (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  -- Caminho no bucket privado "photos": <id do casal>/<id da história>/<id da foto>.jpg
  storage_path text not null check (char_length(storage_path) <= 300),
  width int check (width is null or width > 0),
  height int check (height is null or height > 0),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index story_photos_story on public.story_photos (story_id);

-- ============================================================================
-- Gatilhos
-- ============================================================================

create function app.validate_note() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and not app.couple_has_partner(new.couple_id) then
    raise exception 'notes_need_partner';
  end if;
  new.text := btrim(new.text);
  return new;
end $$;

create trigger notes_defaults before insert or update on public.notes
for each row execute function app.content_defaults();
create trigger notes_validate before insert or update on public.notes
for each row execute function app.validate_note();

create function app.validate_know_card() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and new.id is distinct from auth.uid() then
      raise exception using errcode = 'insufficient_privilege', message = 'not_your_card';
    end if;
    new.user_id := new.id;
    new.created_at := now();
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger know_cards_validate before insert or update on public.know_cards
for each row execute function app.validate_know_card();

create trigger stories_defaults before insert or update on public.stories
for each row execute function app.content_defaults();

create function app.validate_story_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.stories s where s.id = new.story_id and s.couple_id = new.couple_id) then
    raise exception 'story_not_found';
  end if;
  if tg_op = 'INSERT' then
    if split_part(new.storage_path, '/', 1) <> new.couple_id::text then
      raise exception 'photo_path_mismatch';
    end if;
    -- Trava a história: fotos enviadas ao mesmo tempo não passam de 10.
    perform 1 from public.stories s where s.id = new.story_id for update;
    if (select count(*) from public.story_photos p where p.story_id = new.story_id and p.deleted_at is null) >= 10 then
      raise exception 'story_too_many_photos';
    end if;
  end if;
  return new;
end $$;

create trigger story_photos_defaults before insert or update on public.story_photos
for each row execute function app.content_defaults();
create trigger story_photos_validate before insert or update on public.story_photos
for each row execute function app.validate_story_photo();

-- Quem entra no espaço do par leva junto o que criou sozinho (Fase 1). Agora também o cartão,
-- as histórias com fotos e as ideias próprias (o resto da conexão precisa do par).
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
  update public.know_cards set couple_id = p_to where couple_id = p_from;
  update public.stories set couple_id = p_to where couple_id = p_from;
  update public.story_photos set couple_id = p_to where couple_id = p_from;
  update public.couple_ideas set couple_id = p_to where couple_id = p_from;
end $$;

-- ============================================================================
-- Regras de acesso
-- ============================================================================

alter table public.notes enable row level security;
alter table public.know_cards enable row level security;
alter table public.stories enable row level security;
alter table public.story_photos enable row level security;

create policy "recados: o casal lê" on public.notes
  for select to authenticated using (couple_id = app.current_couple_id());
create policy "recados: o casal escreve" on public.notes
  for insert to authenticated with check (couple_id = app.current_couple_id());
create policy "recados: só quem escreveu altera" on public.notes
  for update to authenticated
  using (couple_id = app.current_couple_id() and created_by = auth.uid())
  with check (couple_id = app.current_couple_id() and created_by = auth.uid());

create policy "o que saber: o casal lê" on public.know_cards
  for select to authenticated using (couple_id = app.current_couple_id());
create policy "o que saber: a pessoa cria o próprio" on public.know_cards
  for insert to authenticated with check (user_id = auth.uid() and couple_id = app.current_couple_id());
create policy "o que saber: a pessoa altera o próprio" on public.know_cards
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "histórias: o casal lê" on public.stories
  for select to authenticated using (couple_id = app.current_couple_id());
create policy "histórias: o casal cria" on public.stories
  for insert to authenticated with check (couple_id = app.current_couple_id());
create policy "histórias: o casal altera" on public.stories
  for update to authenticated using (couple_id = app.current_couple_id()) with check (couple_id = app.current_couple_id());

create policy "fotos das histórias: o casal lê" on public.story_photos
  for select to authenticated using (couple_id = app.current_couple_id());
create policy "fotos das histórias: o casal cria" on public.story_photos
  for insert to authenticated with check (couple_id = app.current_couple_id());
create policy "fotos das histórias: o casal altera" on public.story_photos
  for update to authenticated using (couple_id = app.current_couple_id()) with check (couple_id = app.current_couple_id());

revoke all on public.notes, public.know_cards, public.stories, public.story_photos from anon, authenticated;
grant select, insert on public.notes, public.know_cards, public.stories, public.story_photos to authenticated;
grant update (text, deleted_at, updated_at) on public.notes to authenticated;
grant update (clothing_size, shoe_size, ring_size, coffee_order, favorite_foods, food_restrictions, flowers, dislikes,
  notes, updated_at) on public.know_cards to authenticated;
grant update (title, happened_on, body, place, deleted_at, updated_at) on public.stories to authenticated;
grant update (position, deleted_at, updated_at) on public.story_photos to authenticated;
grant select on public.notes, public.know_cards, public.stories, public.story_photos to powersync_role;

select app.publish_for_sync('notes', 'know_cards', 'stories', 'story_photos');
