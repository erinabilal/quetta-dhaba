# Secure Supabase database — how to load

Same idea as the insecure project: empty Supabase project → paste SQL in order → check.

Keep the **insecure** project untouched. Create a **new** project, e.g. `quetta-darbar-SECURE`.

## Files (run in this order)

| Step | File | What it does |
|------|------|----------------|
| 1 | `../20260101000000_baseline_schema.sql` | Same vulnerable baseline schema |
| 2 | `../seed.sql` | Same dummy restaurant data |
| 3 | `20260110000000_fix_roles_rls.sql` | Roles, salary/contact split, real RLS |
| 4 | `20260111000000_fix_integrity.sql` | Price/total/status/payment rules |
| 5 | `20260112000000_fix_audit_crypto.sql` | Audit chain + crypto evidence tables |
| 6 | `20260113000000_fix_staff_directory.sql` | Staff roster view readable by every signed-in role |
| 7 | `seed_secure.sql` | Auth users + `user_profile` links |

## Hosted Supabase (browser)

1. [supabase.com](https://supabase.com) → New project → name it `quetta-darbar-SECURE` → save the DB password.
2. **SQL Editor** → New query → paste file 1 → **Run**.
3. New query → paste file 2 → **Run** (once only).
4. Run files 3, 4, 5, 6, then 7 the same way.
5. If step 7 errors on `auth.users` / `auth.identities` (schema differs by plan/version):
   - Authentication → Users → Add user (email) for:
     - `manager@quetta.app`
     - `cashier@quetta.app`
     - `waiter@quetta.app`
     - `kitchen@quetta.app`
     - password: `quettadhabaforever67` (project only)
   - Then run only the `user_profile` inserts from `seed_secure.sql`, using each user’s UUID from the Auth screen mapped to employee_ids `1`, `7`, `4`, `2`.

## Quick checks

Anonymous (should fail / return empty):

```sql
-- in SQL editor this bypasses RLS; use the API or frontend with the anon key instead
```

With the anon key via curl / Attack Demo, salary and phones must be blocked.

Logged in as manager (frontend or Auth):

```sql
select verify_audit_chain();  -- null means intact
select * from employee_compensation;  -- works for manager only
```

## Project logins (from seed_secure)

| Email | Role | Employee |
|-------|------|----------|
| manager@quetta.app | manager | 1 Ghulam Mustafa |
| cashier@quetta.app | cashier | 7 Waseem Akram |
| waiter@quetta.app | waiter | 4 Salman Khan |
| kitchen@quetta.app | kitchen | 2 Tariq Mehmood |

Password for all: `quettadhabaforever67` (dummy / course only).

## Local Supabase (optional)

Copy the baseline + the `fix_*.sql` files into `supabase/migrations/` in timestamp order, keep `seed.sql`, append `seed_secure.sql` to the seed or run it after `db reset`. Then:

```bash
npx supabase db reset
bash tests/baseline_tests.sh | tee evidence/results_after_secure.txt
```

Most anonymous lines should flip to **BLOCKED**.

## What stays out of these SQL files

TLS/CA, nginx rate limits, timed encrypted backups, and the external AES key service stay in the **local environment** (proposal scope). Columns like `phone_enc` / report `signature` are ready for that work.
