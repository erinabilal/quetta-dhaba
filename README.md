# Quetta Darbar Cafe: staff UI

One React + Vite app that talks to either Supabase backend. Pages call `src/backends/index.js`, which picks `insecure.js` or `secure.js` from `VITE_MODE`.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in URLs and anon keys
npm run dev
```

The deployable app lives at the repo root. `frontend/` is an older copy and is not what Netlify serves.

Never commit `.env.local`. Never put `service_role` or the database password in a `VITE_` variable.

## Modes

| Build | Env | Notes |
|-------|-----|-------|
| Insecure demo site | `VITE_MODE=insecure` plus the `*_INSECURE` pair | No login needed |
| Secure app | `VITE_MODE=secure` plus the `*_SECURE` pair | Do NOT define the `*_INSECURE` variables on this deployment |
| Presentation video | `VITE_ENABLE_SWITCH=true` plus both pairs | Adds a switch button in the banner |

## Schema names

Table and column names live in `src/schema.js` and match the SQL in `supabase/` (lowercase Postgres names), including the `apply_discount` argument names under `RPC`.

## Layout

- `src/backends/common.js`: shared queries
- `src/backends/insecure.js`, `secure.js`: same exports, different behaviour (Auth, roles, directory views)
- `src/backends/attacks.js`: the 14 baseline attacks (C1 to C5, I1 to I9)
- `src/pages/*`: one file per page
