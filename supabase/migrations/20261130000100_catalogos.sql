-- Fase 3 — Conexão: catálogos globais (perguntas do dia e ideias de programas).
-- Qualquer pessoa logada lê; só as migrações escrevem. O conteúdo vem de supabase/catalog/*.json
-- (migração 20261130000200, gerada por scripts/build-catalog.mjs).

-- Acrescenta tabelas à publicação do PowerSync, sem repetir as que já estão nela.
create function app.publish_for_sync(variadic p_tables text[]) returns void
language plpgsql set search_path = '' as $$
declare
  v_table text;
begin
  if not exists (select 1 from pg_publication where pubname = 'powersync') then
    return;
  end if;
  foreach v_table in array p_tables loop
    if not exists (
      select 1 from pg_publication_tables t
      where t.pubname = 'powersync' and t.schemaname = 'public' and t.tablename = v_table
    ) then
      execute format('alter publication powersync add table public.%I', v_table);
    end if;
  end loop;
end $$;

revoke execute on function app.publish_for_sync(text[]) from public;

create table public.questions (
  id int primary key check (id > 0),
  theme text not null check (theme in ('memories', 'daily', 'feelings', 'dreams', 'us', 'gratitude')),
  -- Texto por idioma: {"pt-BR": "…?"}. Os outros idiomas entram depois, sem mudar a tabela.
  texts jsonb not null check (jsonb_typeof(texts) = 'object' and texts ? 'pt-BR')
);

create table public.idea_cards (
  id int primary key check (id > 0),
  -- {"pt-BR": {"title": …, "why": …, "how": …}}
  content jsonb not null check (jsonb_typeof(content) = 'object' and content ? 'pt-BR'),
  duration text not null check (duration in ('short', 'evening', 'day')),
  energy text not null check (energy in ('low', 'medium', 'high')),
  place text not null check (place in ('home', 'talk', 'out', 'full_day')),
  cost text not null check (cost in ('free', 'cheap', 'splurge')),
  -- Coleção completa e cartão da semana são do Premium (Fase 6).
  premium boolean not null default false
);

alter table public.questions enable row level security;
alter table public.idea_cards enable row level security;

create policy "perguntas: quem está logado lê" on public.questions for select to authenticated using (true);
create policy "ideias: quem está logado lê" on public.idea_cards for select to authenticated using (true);

revoke all on public.questions, public.idea_cards from anon, authenticated;
grant select on public.questions, public.idea_cards to authenticated;
grant select on public.questions, public.idea_cards to powersync_role;

select app.publish_for_sync('questions', 'idea_cards');
