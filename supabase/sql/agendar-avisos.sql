-- Agenda os lembretes e o envio dos avisos no Supabase (rodar uma vez no SQL Editor).
--
-- Antes: ligue as extensões pg_cron e pg_net (Database → Extensions), publique a Edge Function
-- (`npx supabase functions deploy push-dispatch`) e defina o segredo dela
-- (`npx supabase secrets set PUSH_DISPATCH_SECRET=<uma senha longa>`).
-- Troque os dois valores entre <> abaixo. Passo a passo em docs/fases/fase-2.md.

select vault.create_secret('https://<id-do-projeto>.supabase.co/functions/v1/push-dispatch', 'push_dispatch_url');
select vault.create_secret('<a mesma senha do PUSH_DISPATCH_SECRET>', 'push_dispatch_secret');

-- A cada minuto: lembretes que venceram entram na fila, e a fila é enviada.
select cron.schedule(
  'lembretes-e-avisos',
  '* * * * *',
  $$ select app.enqueue_due_reminders(); select app.kick_push_dispatch(); $$
);
