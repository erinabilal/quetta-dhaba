# Quetta Darbar Cafe: staff UI

This folder is an older copy. Run and deploy the app from the repository root, using the root `README.md`.

One React + Vite app that talks to either Supabase backend. Pages call `src/backends/index.js`, which picks `insecure.js` or `secure.js` from `VITE_MODE`.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in URLs and anon keys
npm run dev
```

Never commit `.env.local`. Never put `service_role` or the database password in a `VITE_` variable.

## Modes

| Build | Env | Notes |
|-------|-----|-------|
| Insecure demo site | `VITE_MODE=insecure` plus the `*_INSECURE` pair | No login needed |
| Secure app | `VITE_MODE=secure` plus the `*_SECURE` pair | Do NOT define the `*_INSECURE` variables on this deployment |
| Presentation video | `VITE_ENABLE_SWITCH=true` plus both pairs | Adds a switch button in the banner |

## If your schema names differ

Table and column names are guesses in one file: `src/schema.js`. Adjust them to match the SQL (lowercase Postgres names), including the `apply_discount` argument names under `RPC`.

## Layout

- `src/backends/common.js`: shared queries
- `src/backends/insecure.js`, `secure.js`: same exports, different behaviour (Auth, roles, directory views)
- `src/backends/attacks.js`: the 14 baseline attacks (C1 to C5, I1 to I9)
- `src/pages/*`: one file per page
