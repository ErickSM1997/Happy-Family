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
end $$;
