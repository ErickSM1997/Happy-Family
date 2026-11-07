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
end $$;
