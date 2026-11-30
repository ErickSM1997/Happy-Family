-- Fase 4 — Casa justa: peso da tarefa, rodízio e registro do que foi resolvido fora do app.
-- Os pontos de "fazer" e "lembrar" não são guardados: o app calcula a partir destas colunas.

alter table public.tasks
  add column effort smallint not null default 2,
  add column rotation text not null default 'none',
  add column logged boolean not null default false,
  add constraint tasks_effort_check check (effort between 1 and 3),
  add constraint tasks_rotation_check check (rotation in ('none', 'alternate')),
  add constraint tasks_rotation_needs_repeat check (rotation = 'none' or repeat <> 'none');

-- A pessoa muda peso e rodízio; "registrado" (logged) só se define ao criar.
grant update (effort, rotation) on public.tasks to authenticated;
