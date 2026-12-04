# Quetta Darbar — Information Security Project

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
| **INSECURE** | baseline only + `seed.sql` | Show vulnerabilities; Attack Demo page |
| **SECURE** | baseline + all `fix_*.sql` + `seed.sql` + `seed_secure.sql` | Hardened system with Auth/RLS |

Do **not** put the database password or `service_role` key in git or in the frontend.

## Quick start (frontend)

Read **`docs/TEAM_FRONTEND_GUIDE.md`**

## Security write-up

Full vulnerability list, fixes, and proposal principle mapping:  
**`docs/SECURITY_CONTROLS_REPORT.md`**

## Logins (secure project only)

| Email | Role | Password |
|-------|------|----------|
| manager@quetta.app | manager | `quettadhabaforever67` |
| cashier@quetta.app | cashier | `quettadhabaforever67` |
| waiter@quetta.app | waiter | `quettadhabaforever67` |
| kitchen@quetta.app | kitchen | `quettadhabaforever67` |

Dummy accounts for the course project only.
