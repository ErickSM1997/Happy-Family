-- Fase 2 — ajustes da revisão final.

-- 1) Envio dos avisos: cada aviso pego fica reservado por 5 minutos. Sem isso, duas execuções da
--    Edge Function ao mesmo tempo (cada aviso novo chama uma, e o agendamento chama outra a cada
--    minuto) pegavam o mesmo aviso enquanto a primeira ainda enviava, e a pessoa recebia repetido.
--    Enviado, sai da fila; falhou, volta em 2 minutos; se a execução cair no meio, volta quando a
--    reserva vence.
create or replace function public.claim_notifications(p_limit int default 100)
returns table (id bigint, user_id uuid, type text, data jsonb, url text, locale text, tokens text[])
language sql security definer set search_path = '' as $$
  with picked as (
    select o.id from public.notification_outbox o
    where o.sent_at is null and o.send_after <= now() and o.attempts < 5
    order by o.id
    limit greatest(1, least(p_limit, 500))
    for update skip locked
  ), touched as (
    update public.notification_outbox o
    set attempts = o.attempts + 1, send_after = now() + interval '5 minutes'
    from picked where o.id = picked.id
    returning o.id, o.user_id, o.type, o.data, o.url
  )
  select t.id, t.user_id, t.type, t.data, t.url,
    coalesce((select p.locale from public.profiles p where p.id = t.user_id), 'pt-BR'),
    coalesce(array(select d.push_token from public.devices d where d.user_id = t.user_id order by d.last_seen_at desc), '{}')
  from touched t
$$;

-- 2) "Fulano passou uma tarefa para você": não vale para a próxima vez de uma tarefa repetida,
--    que o app cria sozinho ao concluir (já com o mesmo responsável). Passar a tarefa para outra
--    pessoa continua avisando.
create or replace function app.notify_task_change() returns trigger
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
     and ((tg_op = 'INSERT' and new.series_id is null)
          or (tg_op = 'UPDATE' and old.assignee_id is distinct from new.assignee_id)) then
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
