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

-- O app grava done_by junto com done_at (para contar "quem fez" sem internet). O servidor aceita a
-- coluna, mas o gatilho decide o valor: ao concluir, quem está logado; depois, o valor não muda.
grant update (done_by) on public.tasks to authenticated;
drop trigger tasks_validate on public.tasks;
create trigger tasks_validate before insert or update of assignee_id, done_at, done_by on public.tasks
for each row execute function app.validate_task();

-- Mesmo cuidado para quem marcou o item da lista.
grant update (checked_by) on public.list_items to authenticated;
drop trigger list_items_validate on public.list_items;
create trigger list_items_validate before insert or update of list_id, checked_at, checked_by on public.list_items
for each row execute function app.validate_list_item();
