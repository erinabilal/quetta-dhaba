# Quetta Darbar — Information Security Lab

Semester project: secure the Quetta Darbar Cafe management database (Supabase / Postgres) and demonstrate before/after controls mapped to the course proposal.

**Team:** Alishba Memon · Erina Bilal · Haram Shahzad · Maidah Tariq

## What this repo contains

| Path | Purpose |
|------|---------|
| `supabase/migrations/` | Baseline (deliberately insecure) + hardening migrations |
| `supabase/seed.sql` | Dummy restaurant data |
| `supabase/seed_secure.sql` | Auth users + role links for the secure project |
| `tests/baseline_tests.sh` | Anonymous before/after attack checks |
| `frontend/` | **Blank** — teammates build the UI here (see guide) |
| `docs/` | Security report, frontend handoff, load instructions |
| `evidence/` | Save `results_before.txt` / `results_after_*.txt` here |
| `specification/` | Original planning files / PDFs (reference only) |

## Two Supabase projects

| Project | Migrations applied | Purpose |
|---------|-------------------|---------|
| **INSECURE** | baseline only + `seed.sql` | Show vulnerabilities; Attack Lab demos |
| **SECURE** | baseline + all `fix_*.sql` + `seed.sql` + `seed_secure.sql` | Hardened system with Auth/RLS |

Do **not** put the database password or `service_role` key in git or in the frontend.

## Quick start (database people)

1. Create a **private** GitHub repo and push this folder (see `docs/GITHUB_SETUP.md`).
2. Insecure project: run baseline migration + `seed.sql` (already done if you followed earlier steps).
3. Secure project: see `docs/HOW_TO_LOAD_SECURE.md`.
4. Optionally run `tests/baseline_tests.sh` against a **local** Supabase copy and save output under `evidence/`.

## Quick start (frontend teammates)

Read **`docs/TEAM_FRONTEND_GUIDE.md`** end to end, then work only under `frontend/`.

## Security write-up

Full vulnerability list, fixes, and proposal principle mapping:  
**`docs/SECURITY_CONTROLS_REPORT.md`**

## Lab logins (secure project only)

| Email | Role | Password |
|-------|------|----------|
| manager@quetta.lab | manager | `quettadhabaforever67` |
| cashier@quetta.lab | cashier | `quettadhabaforever67` |
| waiter@quetta.lab | waiter | `quettadhabaforever67` |
| kitchen@quetta.lab | kitchen | `quettadhabaforever67` |

Dummy accounts for the course lab only.
