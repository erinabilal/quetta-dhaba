# Frontend teammate handoff guide

You own the **UI only**. The databases already exist on Supabase:

- one **insecure** project (open access — for demos and “before” evidence)
- one **secure** project (Auth + RLS + integrity triggers — for “after”)

Build **one** React app that can talk to either backend. Leave real secrets out of git.

---

## 1. What you are building

A staff-facing web app for Quetta Darbar Cafe:

| Page | Job |
|------|-----|
| Menu | List / filter `menu_item` |
| Tables | Show `restaurant_table` occupancy |
| Orders | Create orders + line items; show status |
| Customers | List customers (secure mode: respect roles) |
| Staff | Staff roster (secure: no salaries for non-managers) |
| Payments | Cashier records payment (secure only, meaningfully) |
| Reports | Daily revenue / simple queries |
| Login | Real Auth on secure; optional fake MD5 login demo on insecure |
| **Attack Demo** | Buttons that replay the baseline attacks and show VULNERABLE / BLOCKED |

### Deployment model (important)

| Build | Env | Talks to |
|-------|-----|----------|
| Site A — insecure demo | `VITE_MODE=insecure` | Insecure Supabase URL + anon key |
| Site B — secure app | `VITE_MODE=secure` | Secure Supabase URL + anon key |
| Optional local demo | `VITE_ENABLE_SWITCH=true` | Can flip backends for the presentation video only |

**Do not** ship the insecure URL/key inside the permanent secure production build.

---

## 2. Suggested folder layout (create this when you scaffold)

```text
frontend/
├── package.json
├── vite.config.js
├── index.html
├── .env.example          ← copy from repo root or keep in sync
├── .env.local            ← YOUR keys only (gitignored)
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── config.js           ← reads VITE_MODE / switch flag
    ├── supabaseClient.js   ← createClient from active config
    ├── backends/
    │   ├── insecure.js     ← getMenu, createOrder, getStaff, runAttack...
    │   └── secure.js       ← same function names; uses Auth + RLS-safe calls
    ├── pages/
    │   ├── Menu.jsx
    │   ├── Orders.jsx
    │   ├── Tables.jsx
    │   ├── Customers.jsx
    │   ├── Staff.jsx
    │   ├── Payments.jsx
    │   ├── Reports.jsx
    │   ├── Login.jsx
    │   └── AttackDemo.jsx
    └── components/
        └── ModeBanner.jsx  ← shows INSECURE (red) vs SECURE (green)
```

Pages must call **backend functions** (`getMenu()`, etc.), not scatter raw Supabase calls everywhere. That keeps insecure vs secure implementations swappable.

---

## 3. One-time setup on your laptop

1. Install **Node.js LTS** and a code editor.
2. Clone the private repo; create a branch, e.g. `feature/frontend-shell`.
3. Scaffold inside `frontend/` (from repo root):

```bash
cd frontend
npm create vite@latest . -- --template react
npm install
npm install @supabase/supabase-js
npm install react-router-dom
```

If Vite complains the folder is not empty, move `README.md` aside temporarily, scaffold, then put the README back.

4. Copy env template:

```bash
cp ../.env.example .env.local
```

Fill in the two project URLs and anon keys you were given. **Never commit `.env.local`.**

5. Run:

```bash
npm run dev
```

---

## 4. Environment variables

| Variable | Meaning |
|----------|---------|
| `VITE_MODE` | `insecure` or `secure` |
| `VITE_SUPABASE_URL_INSECURE` | Insecure project API URL |
| `VITE_SUPABASE_ANON_KEY_INSECURE` | Insecure anon key |
| `VITE_SUPABASE_URL_SECURE` | Secure project API URL |
| `VITE_SUPABASE_ANON_KEY_SECURE` | Secure anon key |
| `VITE_ENABLE_SWITCH` | `true` only for demo builds |

Rules:

- Only `VITE_*` values are exposed to the browser — that is normal for the anon key.
- **Never** put `service_role` or the database password in any `VITE_` variable.
- On Vercel/Netlify, set the same names in Project → Environment Variables (one deployment per mode).

---

## 5. Backend API contract (implement both files)

Same exports in `insecure.js` and `secure.js`:

```text
getMenu()
getTables()
getOrders()
createOrder({ customer_id, table_id, order_type, items: [{ item_id, quantity, special_notes }] })
getCustomers()
getStaff()
getPayments()
createPayment({ order_id, method, reference })
getReports()
login(emailOrUsername, password)      # secure: supabase.auth.signInWithPassword
logout()
getSession()
runAttack(attackId)                   # used by Attack Demo
```

### Behaviour differences

| Action | Insecure | Secure |
|--------|----------|--------|
| Read salaries via staff | Works (bug) | Blocked unless manager; salary in `employee_compensation` |
| Order with `unit_price: 1` | Accepted | Trigger overwrites with menu price |
| PATCH order total to 0 | Works | Rejected |
| Skip Pending → Completed | Works | State machine rejects |
| DELETE order | Works | Forbidden; cancel via status |
| Payment amount 1 | Works | Forced to order total; cashier role |
| `apply_discount(…, 99)` | Works | Manager only, max 20% |
| Anonymous read phones | Works | Blocked |

### Secure schema reminders for UI authors

- `employee` no longer has `salary`, `phone_number`, or `address`.
- Salaries: `employee_compensation` (manager).
- Private contact: `employee_private` (manager).
- Waiters should use `customer_directory` (names) or role-safe queries — not raw customer phones.
- Login emails (project):

  - `manager@quetta.app`
  - `cashier@quetta.app`
  - `waiter@quetta.app`
  - `kitchen@quetta.app`
  - password: `quettadhabaforever67`

---

## 6. Attack Demo page (required for demos)

One button per test from `tests/baseline_tests.sh`, for example:

| ID | Button label |
|----|----------------|
| C1 | Read all employee salaries |
| C2 | Read customer phone numbers |
| C3 | Read employee addresses |
| C4 | Read password hashes (`app_user`) |
| C5 | Read salary via `staff_directory` |
| I1 | Add order item with unit_price = 1 |
| I2 | Set order total to 0 |
| I3 | Jump status Pending → Completed |
| I4 | Delete an order |
| I5 | Record payment of amount 1 |
| I6 | Edit a daily_report revenue |
| I7 | Promote waiter → manager on `app_user` |
| I8 | RPC `apply_discount` 99% |
| I9 | Check audit_log readable / present |

Each run should show **VULNERABLE** (red) or **BLOCKED** (green) plus a one-line principle (confidentiality / integrity / …).

Guidelines:

- Prefer acting on disposable demo rows you create and clean up.
- On the insecure site, optionally show that the anon key is visible in the Network tab (teaching point).
- Include a “hidden manager button” that is only `display:none` in React but still calls the API — shows UI hiding ≠ security.
- Formal evidence for the report still comes from `baseline_tests.sh` on a **local** project when possible; hosted Attack Demo is for demonstration.

---

## 7. UI / UX expectations

- Clear **ModeBanner**: `INSECURE` vs `SECURE`.
- Secure mode: routes guarded by session; show role from `user_profile` if you fetch it.
- Do not build a card-heavy marketing site — this is an internal ops tool.
- Mobile-usable is enough; polish is welcome but security behaviour matters more for the course.

Useful read-only queries for Reports (adapt names to Postgres lowercase): see `specification/queries.txt`.

---

## 8. Git rules for frontend people

1. Branch off `main`: `feature/menu-page`, `feature/attack-demo`, etc.
2. Never commit `.env.local`.
3. Before every push, run `git status` and confirm no keys.
4. Open a **Pull Request**; do not push straight to `main` if protection is on.
5. Coordinate with Erina (Auth/RLS) if the secure API returns unexpected 401/403 — that is often correct RLS, not a frontend bug.

---

## 9. Sharing with the rest of the team

- Demo insecure site URL + secure site URL (two Vercel/Netlify projects from the same repo).
- Put env vars in the host dashboard, not in Discord/WhatsApp as permanent storage.
- If a key ever lands in git history: **rotate the key in Supabase first**, then clean history / treat the key as burned.

---

## 10. Definition of done (frontend)

- [ ] App runs locally with `.env.local`
- [ ] Menu, Orders, Staff work on **insecure** mode without login
- [ ] Login works on **secure** mode for all four roles
- [ ] Manager can see compensation; waiter cannot
- [ ] Attack Demo shows opposite results on insecure vs secure builds
- [ ] Mode banner visible
- [ ] No secrets in the repo
- [ ] README section in PR describing how to run the UI

---

## 11. Who to ask

| Topic | Owner (from proposal) |
|-------|------------------------|
| Auth, RLS, integrity triggers | Erina Bilal |
| Hashing, signatures, field encryption, password project | Haram Shahzad |
| Backups, rate limiting, risk docs | Maidah Tariq |
| CA, TLS, keys | Alishba Memon |
| This UI | Frontend teammates (you) |

If anything in the secure schema blocks a legitimate screen, open an issue / PR comment with the exact request, role, and error body — do not weaken RLS from the client.
