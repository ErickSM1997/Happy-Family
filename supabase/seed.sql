-- Dados de exemplo (só desenvolvimento): o casal Ana e Bruno, para testar em dois aparelhos.
-- Entre com ana@exemplo.com ou bruno@exemplo.com. Na réplica local, o código de entrada
-- aparece em http://127.0.0.1:54324/messages?to=ana@exemplo.com (na CLI oficial, no Inbucket).
-- Para testar o convite do zero, use qualquer outro e-mail.
do $$
declare
  v_ana constant uuid := 'a0a0a0a0-0000-4000-8000-00000000a0a0';
  v_bruno constant uuid := 'b0b0b0b0-0000-4000-8000-00000000b0b0';
  v_couple constant uuid := 'c0c0c0c0-0000-4000-8000-00000000c0c0';
  v_cfg public.app_config;
begin
  select * into v_cfg from public.app_config;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values
    ('00000000-0000-0000-0000-000000000000', v_ana, 'authenticated', 'authenticated', 'ana@exemplo.com', '', now(),
     '{"provider":"email","providers":["email"]}', '{"locale":"pt-BR","name":"Ana","timezone":"America/Sao_Paulo"}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_bruno, 'authenticated', 'authenticated', 'bruno@exemplo.com', '', now(),
     '{"provider":"email","providers":["email"]}', '{"locale":"pt-BR","name":"Bruno","timezone":"America/Sao_Paulo"}',
     now(), now(), '', '', '', '')
  on conflict (id) do nothing;

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values
    (v_ana::text, v_ana, jsonb_build_object('sub', v_ana::text, 'email', 'ana@exemplo.com', 'email_verified', true),
     'email', now(), now(), now()),
    (v_bruno::text, v_bruno, jsonb_build_object('sub', v_bruno::text, 'email', 'bruno@exemplo.com', 'email_verified', true),
     'email', now(), now(), now())
  on conflict do nothing;

  update public.profiles set pronoun = 'she', birthday = '1993-08-21' where id = v_ana;
  update public.profiles set pronoun = 'he', birthday = '1991-12-02' where id = v_bruno;

  insert into public.consents (user_id, terms_version, privacy_version, age_confirmed)
  values (v_ana, v_cfg.terms_version, v_cfg.privacy_version, true),
         (v_bruno, v_cfg.terms_version, v_cfg.privacy_version, true);

  insert into public.couples (id, started_on, timezone, created_by)
  values (v_couple, '2021-03-14', 'America/Sao_Paulo', v_ana)
  on conflict (id) do nothing;

  insert into public.couple_members (couple_id, user_id, slot)
  values (v_couple, v_ana, 1), (v_couple, v_bruno, 2)
  on conflict do nothing;

  -- Organização (Fase 2): datas relativas a hoje, para o exemplo estar sempre "fresco".
  insert into public.categories (id, couple_id, created_by, name, color) values
    ('c1000000-0000-4000-8000-000000000001', v_couple, v_ana, 'Casa', 'teal'),
    ('c1000000-0000-4000-8000-000000000002', v_couple, v_bruno, 'Trabalho', 'sky'),
    ('c1000000-0000-4000-8000-000000000003', v_couple, v_ana, 'Lazer', 'coral')
  on conflict do nothing;

  insert into public.events (id, couple_id, created_by, title, kind, start_date, start_time, end_date, end_time,
    timezone, location, category_id, owner_id, repeat, repeat_interval, repeat_weekdays, reminders) values
    ('e1000000-0000-4000-8000-000000000001', v_couple, v_ana, 'Jantar no restaurante novo', 'event',
      current_date + 2, '20:00', current_date + 2, '22:00', 'America/Sao_Paulo', 'Rua das Flores, 120',
      'c1000000-0000-4000-8000-000000000003', null, 'none', 1, 0, 2),
    ('e1000000-0000-4000-8000-000000000002', v_couple, v_ana, 'Consulta no dentista', 'event',
      current_date + 5, '14:00', current_date + 5, '15:00', 'America/Sao_Paulo', null,
      null, v_ana, 'none', 1, 0, 6),
    ('e1000000-0000-4000-8000-000000000003', v_couple, v_bruno, 'Viagem para a serra', 'trip',
      current_date + 12, null, current_date + 14, null, 'America/Sao_Paulo', 'Campos do Jordão',
      'c1000000-0000-4000-8000-000000000003', null, 'none', 1, 0, 4),
    ('e1000000-0000-4000-8000-000000000004', v_couple, v_bruno, 'Aula de dança', 'event',
      current_date, '19:00', current_date, '20:00', 'America/Sao_Paulo', null,
      'c1000000-0000-4000-8000-000000000003', null, 'weekly', 1, 20, 2)
  on conflict do nothing;

  insert into public.tasks (id, couple_id, created_by, title, assignee_id, due_date, repeat, repeat_interval, done_at, done_by) values
    ('a1000000-0000-4000-8000-000000000001', v_couple, v_ana, 'Pagar a conta de luz', v_bruno, current_date, 'none', 1, null, null),
    ('a1000000-0000-4000-8000-000000000002', v_couple, v_bruno, 'Comprar ração do Pipoca', null, current_date + 3, 'none', 1, null, null),
    ('a1000000-0000-4000-8000-000000000003', v_couple, v_ana, 'Marcar a revisão do carro', v_ana, null, 'none', 1, null, null),
    ('a1000000-0000-4000-8000-000000000004', v_couple, v_bruno, 'Trocar a roupa de cama', null, current_date + 1, 'weekly', 1, null, null),
    ('a1000000-0000-4000-8000-000000000005', v_couple, v_ana, 'Trocar a lâmpada da cozinha', v_bruno, current_date - 1, 'none', 1,
      now() - interval '20 hours', v_bruno)
  on conflict do nothing;

  insert into public.lists (id, couple_id, created_by, name, kind, icon) values
    ('11000000-0000-4000-8000-000000000001', v_couple, v_ana, 'Mercado', 'grocery', 'cart'),
    ('11000000-0000-4000-8000-000000000002', v_couple, v_bruno, 'Filmes para ver juntos', 'watch', 'clapperboard')
  on conflict do nothing;

  insert into public.list_items (id, couple_id, list_id, created_by, title, quantity, position, checked_at, checked_by) values
    ('12000000-0000-4000-8000-000000000001', v_couple, '11000000-0000-4000-8000-000000000001', v_ana, 'Café', '2 pacotes', 1, null, null),
    ('12000000-0000-4000-8000-000000000002', v_couple, '11000000-0000-4000-8000-000000000001', v_bruno, 'Leite', '6 caixas', 2, now(), v_bruno),
    ('12000000-0000-4000-8000-000000000003', v_couple, '11000000-0000-4000-8000-000000000001', v_ana, 'Pão de forma', null, 3, null, null),
    ('12000000-0000-4000-8000-000000000004', v_couple, '11000000-0000-4000-8000-000000000001', v_bruno, 'Banana', '1 dúzia', 4, null, null),
    ('12000000-0000-4000-8000-000000000005', v_couple, '11000000-0000-4000-8000-000000000001', v_ana, 'Arroz', '5 kg', 5, null, null),
    ('12000000-0000-4000-8000-000000000006', v_couple, '11000000-0000-4000-8000-000000000001', v_ana, 'Sabão em pó', null, 6, now(), v_ana),
    ('12000000-0000-4000-8000-000000000007', v_couple, '11000000-0000-4000-8000-000000000002', v_bruno, 'Central do Brasil', null, 1, null, null),
    ('12000000-0000-4000-8000-000000000008', v_couple, '11000000-0000-4000-8000-000000000002', v_ana, 'O Auto da Compadecida', null, 2, null, null),
    ('12000000-0000-4000-8000-000000000009', v_couple, '11000000-0000-4000-8000-000000000002', v_bruno, 'Cidade de Deus', null, 3, now(), v_ana)
  on conflict do nothing;

  -- Conexão (Fase 3). Cada parte entra "como" a pessoa (request.jwt.claims), para as regras do servidor
  -- valerem; só o histórico da pergunta do dia (dias já fechados) entra direto, já revelado.
  -- Pergunta do dia: 4 dias seguidos (recorde) há uma semana e os 3 últimos (sequência atual);
  -- hoje ninguém respondeu ainda (para o teste de ponta a ponta começar do zero).
  insert into public.daily_questions (couple_id, day, question_id, answered_1_at, answered_2_at, answer_1, answer_2, revealed_at)
  select v_couple, d.day, app.question_for_day(v_couple, d.day),
         d.day + time '20:10', d.day + time '21:05', d.a1, d.a2, d.day + time '21:05'
  from (values
    (app.couple_today(v_couple) - 9, 'Quando você me mandou mensagem às 3 da manhã só para dizer boa noite.', 'O dia em que a gente se perdeu em Ouro Preto e achou aquele café.'),
    (app.couple_today(v_couple) - 8, 'Viajar para o Nordeste no ano que vem.', 'Aprender a cozinhar uma moqueca de verdade, junto com você.'),
    (app.couple_today(v_couple) - 7, 'Seu jeito de rir alto no cinema.', 'Como você lembra do nome de todo mundo.'),
    (app.couple_today(v_couple) - 6, 'Um domingo sem celular, com sol e almoço demorado.', 'Café na varanda e nenhuma pressa.'),
    (app.couple_today(v_couple) - 3, 'Ter paciência quando estou cansada.', 'Avisar quando vou chegar tarde.'),
    (app.couple_today(v_couple) - 2, 'Pizza de calabresa, sem discussão.', 'Japonês. Sempre japonês.'),
    (app.couple_today(v_couple) - 1, 'Que você me escuta de verdade.', 'Que você me faz querer ser melhor.')
  ) as d(day, a1, a2)
  on conflict (couple_id, day) do nothing;

  -- Decidir juntos: uma enquete aberta (Ana votou, falta o Bruno) e uma fechada.
  perform set_config('request.jwt.claims', json_build_object('sub', v_ana, 'role', 'authenticated')::text, true);
  insert into public.polls (id, couple_id, question) values
    ('d1000000-0000-4000-8000-000000000001', v_couple, 'O que jantamos hoje?')
  on conflict do nothing;
  insert into public.poll_options (id, poll_id, couple_id, label, position) values
    ('d2000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', v_couple, 'Pizza', 0),
    ('d2000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000001', v_couple, 'Japonês', 1),
    ('d2000000-0000-4000-8000-000000000003', 'd1000000-0000-4000-8000-000000000001', v_couple, 'Comida caseira', 2)
  on conflict do nothing;
  insert into public.poll_votes (poll_id, couple_id, user_id, option_id) values
    ('d1000000-0000-4000-8000-000000000001', v_couple, v_ana, 'd2000000-0000-4000-8000-000000000003')
  on conflict do nothing;

  perform set_config('request.jwt.claims', json_build_object('sub', v_bruno, 'role', 'authenticated')::text, true);
  insert into public.polls (id, couple_id, question) values
    ('d1000000-0000-4000-8000-000000000002', v_couple, 'Filme ou série no sábado?')
  on conflict do nothing;
  insert into public.poll_options (id, poll_id, couple_id, label, position) values
    ('d2000000-0000-4000-8000-000000000004', 'd1000000-0000-4000-8000-000000000002', v_couple, 'Filme', 0),
    ('d2000000-0000-4000-8000-000000000005', 'd1000000-0000-4000-8000-000000000002', v_couple, 'Série', 1)
  on conflict do nothing;
  insert into public.poll_votes (poll_id, couple_id, user_id, option_id) values
    ('d1000000-0000-4000-8000-000000000002', v_couple, v_bruno, 'd2000000-0000-4000-8000-000000000004')
  on conflict do nothing;
  perform set_config('request.jwt.claims', json_build_object('sub', v_ana, 'role', 'authenticated')::text, true);
  insert into public.poll_votes (poll_id, couple_id, user_id, option_id) values
    ('d1000000-0000-4000-8000-000000000002', v_couple, v_ana, 'd2000000-0000-4000-8000-000000000004')
  on conflict do nothing;

  -- Fazer juntos: os dois curtiram "Noite de massa caseira" (match, programa já feito);
  -- cada um tem outras curtidas que o par ainda não viu.
  insert into public.idea_swipes (couple_id, user_id, idea_id, liked) values
    (v_couple, v_ana, 1, true), (v_couple, v_ana, 3, true), (v_couple, v_ana, 7, true), (v_couple, v_ana, 2, false)
  on conflict do nothing;
  perform set_config('request.jwt.claims', json_build_object('sub', v_bruno, 'role', 'authenticated')::text, true);
  insert into public.idea_swipes (couple_id, user_id, idea_id, liked) values
    (v_couple, v_bruno, 1, true), (v_couple, v_bruno, 4, true), (v_couple, v_bruno, 8, false)
  on conflict do nothing;
  update public.plans set done_at = now() - interval '3 days', review = 'Fizemos nhoque e sobrou para o almoço.'
  where couple_id = v_couple and idea_id = 1 and done_at is null;

  -- Recados, "o que saber" e histórias.
  insert into public.notes (id, couple_id, text) values
    ('f1000000-0000-4000-8000-000000000001', v_couple, 'Deixei a marmita pronta na geladeira. Bom trabalho!')
  on conflict do nothing;
  insert into public.know_cards (id, couple_id, user_id, clothing_size, shoe_size, coffee_order, favorite_foods, flowers, dislikes)
  values (v_bruno, v_couple, v_bruno, 'G', '42', 'Expresso duplo', 'Japonês, feijoada', 'Não ligo para flores, prefiro chocolate',
          'Barulho de manhã cedo')
  on conflict do nothing;
  insert into public.stories (id, couple_id, title, happened_on, body, place) values
    ('f2000000-0000-4000-8000-000000000001', v_couple, 'O primeiro encontro', '2021-03-14',
     'Era para ser um café rápido e viraram cinco horas de conversa.', 'Café do Centro, São Paulo')
  on conflict do nothing;

  perform set_config('request.jwt.claims', json_build_object('sub', v_ana, 'role', 'authenticated')::text, true);
  insert into public.notes (id, couple_id, text) values
    ('f1000000-0000-4000-8000-000000000002', v_couple, 'Comprei aquele chocolate que você gosta. Está escondido no armário de cima.'),
    ('f1000000-0000-4000-8000-000000000003', v_couple, 'Obrigada por ontem. Foi exatamente o que eu precisava.')
  on conflict do nothing;
  insert into public.know_cards (id, couple_id, user_id, clothing_size, shoe_size, ring_size, coffee_order, favorite_foods, food_restrictions, flowers)
  values (v_ana, v_couple, v_ana, 'M', '37', '14', 'Cappuccino sem açúcar', 'Lasanha, açaí', 'Sem lactose', 'Girassol')
  on conflict do nothing;
  insert into public.stories (id, couple_id, title, happened_on, body, place) values
    ('f2000000-0000-4000-8000-000000000002', v_couple, 'Viagem para Paraty', '2023-07-08',
     'Choveu os três dias e foi a melhor viagem que fizemos.', 'Paraty, RJ')
  on conflict do nothing;
  perform set_config('request.jwt.claims', '', true);

  -- Horários "de verdade" para a lista de recados (os gatilhos gravam o agora).
  alter table public.notes disable trigger notes_defaults;
  update public.notes set created_at = now() - interval '2 days' where id = 'f1000000-0000-4000-8000-000000000001';
  update public.notes set created_at = now() - interval '1 day' where id = 'f1000000-0000-4000-8000-000000000002';
  alter table public.notes enable trigger notes_defaults;


  -- Casa justa (Fase 4): pesos, um rodízio e o que cada um fez e lembrou hoje (a Ana segurou mais
  -- nesta semana, então o cartão sugere uma tarefa para o Bruno).
  update public.tasks set effort = 1 where id in ('a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002',
    'a1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000005');
  insert into public.tasks (id, couple_id, created_by, title, assignee_id, due_date, repeat, repeat_interval, effort, rotation, logged, done_at, done_by) values
    ('a1000000-0000-4000-8000-000000000006', v_couple, v_ana, 'Tirar o lixo', v_ana, current_date, 'weekly', 1, 1, 'alternate', false, null, null),
    ('a1000000-0000-4000-8000-000000000007', v_couple, v_ana, 'Faxina no banheiro', v_ana, current_date, 'none', 1, 3, 'none', false, now() - interval '2 hours', v_ana),
    ('a1000000-0000-4000-8000-000000000008', v_couple, v_bruno, 'Lavar a louça do jantar', null, current_date, 'none', 1, 2, 'none', false, now() - interval '90 minutes', v_ana),
    ('a1000000-0000-4000-8000-000000000009', v_couple, v_ana, 'Organizar o armário', v_ana, null, 'none', 1, 2, 'none', false, now() - interval '1 hour', v_ana),
    ('a1000000-0000-4000-8000-000000000010', v_couple, v_ana, 'Paguei a conta de internet', v_ana, null, 'none', 1, 1, 'none', true, now() - interval '50 minutes', v_ana),
    ('a1000000-0000-4000-8000-000000000011', v_couple, v_bruno, 'Levei o Pipoca ao veterinário', v_bruno, null, 'none', 1, 2, 'none', true, now() - interval '40 minutes', v_bruno)
  on conflict do nothing;

  -- Os avisos gerados pelos exemplos acima não são para enviar.
  delete from public.notification_outbox where user_id in (v_ana, v_bruno) and sent_at is null;
end $$;
