-- Cutucada: lembrete gentil para o par sobre uma tarefa. No máximo uma por hora por tarefa (hora do
-- servidor) e o tom sobe a cada nova cutucada da mesma tarefa: nível 1 → 2 → 3, e fica no 3.
-- A cutucada sobe pela fila do PowerSync; o que for recusado aqui some do aparelho no próximo
-- ponto de sincronização (o app já avisa antes, com as cutucadas que tem no banco local).

create function app.validate_nudge() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks;
  v_actor uuid := coalesce(auth.uid(), new.created_by);
  v_previous int;
begin
  -- Trava a tarefa: duas cutucadas ao mesmo tempo não passam juntas pelo limite de 1 por hora.
  select * into v_task from public.tasks t where t.id = new.task_id for update;
  if v_task.id is null or v_task.couple_id <> new.couple_id then
    raise exception 'invalid_task';
  end if;
  if v_task.deleted_at is not null or v_task.done_at is not null then
    raise exception 'task_closed';
  end if;
  if v_task.assignee_id is not null and v_task.assignee_id = v_actor then
    raise exception 'nudge_self';
  end if;
  if not exists (
    select 1 from public.couple_members m
    where m.couple_id = new.couple_id and m.left_at is null and m.user_id <> v_actor
  ) then
    raise exception 'no_partner';
  end if;
  if exists (
    select 1 from public.task_nudges n
    where n.task_id = new.task_id and n.created_at > now() - interval '1 hour'
  ) then
    raise exception 'nudge_too_soon';
  end if;

  select count(*) into v_previous from public.task_nudges n where n.task_id = new.task_id;
  new.level := least(3, v_previous + 1);
  return new;
end $$;

revoke execute on function app.validate_nudge() from public, anon, authenticated;

-- Roda depois de task_nudges_defaults (ordem alfabética): created_by e created_at já são do servidor.
create trigger task_nudges_validate before insert on public.task_nudges
for each row execute function app.validate_nudge();
