# Putting this project on GitHub

## Target structure (after you push)

```text
quetta-darbar-infosec/          (or whatever you name the private repo)
├── README.md
├── .gitignore
├── .env.example                ← placeholders only
├── supabase/
│   ├── migrations/
│   │   ├── 20260101000000_baseline_schema.sql
│   │   ├── 20260110000000_fix_roles_rls.sql
│   │   ├── 20260111000000_fix_integrity.sql
│   │   └── 20260112000000_fix_audit_crypto.sql
│   ├── seed.sql
│   ├── seed_secure.sql
│   └── link_auth_users.sql     ← fallback if Auth SQL insert fails
├── frontend/                   ← LEFT BLANK for UI teammates
│   └── README.md
├── tests/
│   └── baseline_tests.sh
├── evidence/
│   └── .gitkeep
├── docs/
│   ├── GITHUB_SETUP.md
│   ├── TEAM_FRONTEND_GUIDE.md
│   ├── SECURITY_CONTROLS_REPORT.md
│   └── HOW_TO_LOAD_SECURE.md
└── specification/              ← original notes/PDFs (optional to keep)
```

The `frontend/` folder has **no app code** yet — only a short README. Teammates scaffold Vite/React there.

---

## Step-by-step (repo owner — do this once)

### 1. Confirm secrets are not in the folder

- No `.env`, `.env.local`, or files containing `eyJ...` keys or database passwords.
- `.gitignore` already ignores `.env` and `.env.*`.

### 2. Create a private repository on GitHub

1. GitHub → **New repository**.
2. Name example: `quetta-darbar-infosec`.
3. Visibility: **Private**.
4. Do **not** add a README/license if this folder already has files (avoids merge noise).
5. Create the repo.

### 3. Push from your machine

In PowerShell, from this project folder:

```powershell
cd "C:\Users\Bilal\Documents\erina project\quettadb"

git init
git add .
git status
# Read the file list. If you see .env or anything with real keys, stop and remove it.

git commit -m "Initial lab: insecure baseline, secure migrations, docs, blank frontend"

git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/quetta-darbar-infosec.git
git push -u origin main
```

Replace `YOUR_USERNAME` / repo name with yours. If GitHub asks you to sign in, use a personal access token or GitHub CLI (`gh auth login`).

### 4. Invite teammates

Repo → **Settings** → **Collaborators** → Add each teammate  
(or add everyone to a free GitHub Organization, then grant the org access).

### 5. Turn on secret protection

Repo → **Settings** → **Code security** → enable:

- Secret scanning  
- Push protection  

### 6. Protect `main` (recommended)

Repo → **Settings** → **Branches** → Branch protection rule for `main`:

- Require a pull request before merging  

### 7. Share Supabase access the right way

- Invite teammates to the Supabase **organization/project** (Team), not by sharing your account password.
- Frontend people only need each project’s **URL + anon key** (via password manager or a shared sealed note).
- Only one person should hold the **database password** and **service_role** key.

---

## What never goes on GitHub

| Item | Why |
|------|-----|
| Database password | Full DB access |
| `service_role` key | Bypasses all RLS |
| Real `.env` / `.env.local` | Contains live keys |
| CA / signing private keys | Key compromise |
| Live Quetta Darbar production project | Out of scope / ethics |

The **anon** key is public-by-design in a browser app. On the **insecure** project it is effectively a master key because policies are open — expect that project to be wipeable; rebuild from the SQL files.

---

## Everyday teammate workflow

```powershell
git clone https://github.com/YOUR_USERNAME/quetta-darbar-infosec.git
cd quetta-darbar-infosec
git checkout -b feature/your-feature-name
# ... work ...
git add .
git commit -m "Describe why you changed something"
git push -u origin feature/your-feature-name
# Open a Pull Request on GitHub into main
```

Frontend work: only under `frontend/`.  
Database migrations: agree who owns which file so timestamps do not collide (Erina: Auth/RLS; others as in the proposal roles).
