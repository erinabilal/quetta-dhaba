-- Secure-project additions only.
-- Run AFTER:
--   1) baseline schema
--   2) seed.sql  (business dummy data)
--   3) all three fix_*.sql migrations
--
-- Creates Supabase Auth users (dummy project passwords), links user_profile,
-- fills password_hash_demo / key_registry stubs.
-- Dummy only — never reuse these passwords outside the course project.

create extension if not exists pgcrypto with schema extensions;

-- ---------- Auth users (email confirmed) ----------
-- Login emails / password (all roles):
--   manager@quetta.app  / quettadhabaforever67
--   cashier@quetta.app  / quettadhabaforever67
--   waiter@quetta.app   / quettadhabaforever67
--   kitchen@quetta.app  / quettadhabaforever67

do $$
declare
  v_manager uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
  v_cashier uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2';
  v_waiter  uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3';
  v_kitchen uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa4';
  v_pw text := extensions.crypt('quettadhabaforever67', extensions.gen_salt('bf'));
begin
  -- skip if already seeded
  if exists (select 1 from auth.users where email = 'manager@quetta.app') then
    raise notice 'secure auth users already present — skipping insert';
    return;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change_token_new, email_change
  ) values
    ('00000000-0000-0000-0000-000000000000', v_manager, 'authenticated', 'authenticated',
     'manager@quetta.app', v_pw, now(),
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_cashier, 'authenticated', 'authenticated',
     'cashier@quetta.app', v_pw, now(),
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_waiter, 'authenticated', 'authenticated',
     'waiter@quetta.app', v_pw, now(),
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', v_kitchen, 'authenticated', 'authenticated',
     'kitchen@quetta.app', v_pw, now(),
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
     now(), now(), '', '', '', '');

  insert into auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  ) values
    (v_manager, v_manager,
     format('{"sub":"%s","email":"manager@quetta.app"}', v_manager)::jsonb,
     'email', v_manager::text, now(), now(), now()),
    (v_cashier, v_cashier,
     format('{"sub":"%s","email":"cashier@quetta.app"}', v_cashier)::jsonb,
     'email', v_cashier::text, now(), now(), now()),
    (v_waiter, v_waiter,
     format('{"sub":"%s","email":"waiter@quetta.app"}', v_waiter)::jsonb,
     'email', v_waiter::text, now(), now(), now()),
    (v_kitchen, v_kitchen,
     format('{"sub":"%s","email":"kitchen@quetta.app"}', v_kitchen)::jsonb,
     'email', v_kitchen::text, now(), now(), now());

  -- employee ids from seed.sql: 1=manager, 7=cashier, 4=waiter, 2=head chef/kitchen
  insert into public.user_profile (user_id, employee_id, role, is_active) values
    (v_manager, 1, 'manager', true),
    (v_cashier, 7, 'cashier', true),
    (v_waiter,  4, 'waiter',  true),
    (v_kitchen, 2, 'kitchen', true)
  on conflict (user_id) do nothing;
end $$;

-- ---------- Password-cracking demo rows (dummy; not used for login) ----------
insert into public.password_hash_demo (username, md5_hash, bcrypt_hash) values
  ('manager1', md5('manager123'),  extensions.crypt('manager123',  extensions.gen_salt('bf'))),
  ('cashier1', md5('welcome1'),    extensions.crypt('welcome1',    extensions.gen_salt('bf'))),
  ('waiter1',  md5('password123'), extensions.crypt('password123', extensions.gen_salt('bf'))),
  ('waiter2',  md5('qwerty'),      extensions.crypt('qwerty',      extensions.gen_salt('bf'))),
  ('kitchen1', md5('chef2020'),    extensions.crypt('chef2020',    extensions.gen_salt('bf')))
on conflict (username) do nothing;

-- ---------- Key / cert registry stubs (metadata only) ----------
insert into public.key_registry (key_id, purpose, status) values
  ('report-signing-1', 'daily_report RSA/ECDSA signatures', 'active'),
  ('backup-signing-1', 'backup_manifest signatures', 'active'),
  ('field-aes-1',      'phone/address field encryption (held outside DB)', 'active')
on conflict (key_id) do nothing;

insert into public.cert_register (serial, subject, cert_type) values
  ('PROJ-ROOT-1', 'CN=Quetta Darbar Root CA', 'root'),
  ('PROJ-INT-1',  'CN=Quetta Darbar Intermediate CA', 'intermediate'),
  ('PROJ-SRV-1',  'CN=localhost', 'server')
on conflict (serial) do nothing;
