-- Fallback if seed_secure.sql cannot insert into auth.users.
-- 1) Create the four users in Authentication → Users (password quettadhabaforever67).
-- 2) Replace the four UUIDs below with the real ones from the dashboard.
-- 3) Run this file.

-- employee_id mapping from seed.sql:
--   1 = manager (Ghulam Mustafa)
--   7 = cashier (Waseem Akram)
--   4 = waiter  (Salman Khan)
--   2 = kitchen (Tariq Mehmood)

insert into public.user_profile (user_id, employee_id, role, is_active) values
  ('PASTE-MANAGER-UUID-HERE', 1, 'manager', true),
  ('PASTE-CASHIER-UUID-HERE', 7, 'cashier', true),
  ('PASTE-WAITER-UUID-HERE',  4, 'waiter',  true),
  ('PASTE-KITCHEN-UUID-HERE', 2, 'kitchen', true)
on conflict (user_id) do update
  set employee_id = excluded.employee_id,
      role        = excluded.role,
      is_active   = excluded.is_active;
