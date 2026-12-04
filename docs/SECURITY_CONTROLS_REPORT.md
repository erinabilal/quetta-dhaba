# Quetta Darbar — Vulnerability & Controls Report

**System:** Quetta Darbar Cafe Management Suite (Supabase Postgres + auto REST API)  
**Context:** Information Security semester project — Module 1 technical implementation  
**Baseline:** deliberately insecure schema (`20260101000000_baseline_schema.sql`)  
**Hardened:** stacked migrations `fix_roles_rls` → `fix_integrity` → `fix_audit_crypto`  
**Ethics:** All attacks use dummy data on project databases only. The live customer production system is out of scope and is never tested.

This document maps each baseline weakness to: (1) what an attacker could do, (2) what we changed, (3) which proposal security property / principle it implements, and (4) how to demonstrate before/after.

---

## 1. Proposal security requirements (reminder)

| Property | Requirement (from proposal) |
|----------|------------------------------|
| **Confidentiality** | Customer phones and staff salary/phone/address visible only to authorised roles (salary: manager only); data encrypted in transit; sensitive fields at rest |
| **Integrity** | Prices, order totals and statuses cannot be altered outside business rules; every change is traceable; reports can be verified as untampered |
| **Availability** | Ordering works during opening hours; max downtime 1 hour; restore within 30 minutes from a backup ≤ 24 hours old |

Additional Module 1 areas: **PKI**, **hashing & signatures**, **password hashing**, **key management**, each with before/after tests where applicable.

---

## 2. Baseline insecure design (what we started with)

The insecure database is not “broken by accident.” Weaknesses were introduced on purpose so the team can prove each fix.

### 2.1 Schema shape

Core restaurant tables: `restaurant`, `menu_item`, `customer`, `restaurant_table`, `employee`, `orders`, `order_item`, plus extra demo objects:

| Object | Intentional weakness |
|--------|----------------------|
| RLS enabled + policy `baseline_open` (`USING (true)`) | Anyone with the anon key can read/write everything |
| `employee.salary`, `phone_number`, `address` on the same row as public staff fields | No way to hide salary with row-level policies alone |
| `app_user.password_md5` | Unsalted MD5 login table for cracking demo; world-readable |
| `staff_directory` view | Runs with owner rights → leaks salary even if table RLS were tighter |
| `order_item.unit_price` | Taken from the client |
| `orders.total_amount` | Writable by clients; sync trigger only runs when items change |
| `orders.status` | Any jump allowed |
| `payment.amount` | Client-supplied; rows deletable |
| `daily_report` | Unsigned, editable revenue |
| `apply_discount()` | `SECURITY DEFINER`, no role check, no cap, callable by `anon` |

### 2.2 Test script IDs

`tests/baseline_tests.sh` labels each check **VULNERABLE** or **BLOCKED**. IDs below match that script and the proposal matrix.

---

## 3. Vulnerability catalogue and remediation

### C1 / C3 — Anonymous read of employee salaries and contact details

| | |
|--|--|
| **Before** | `GET /rest/v1/employee?select=name,salary` (and address/phone) succeeds with the anon key. |
| **Principle** | Confidentiality, least privilege, RBAC |
| **Change** | Migration `fix_roles_rls`: move `salary` → `employee_compensation`; move `phone_number`/`address` → `employee_private`; drop open policies; manager-only RLS on those tables; public `employee` roster without sensitive columns. |
| **After** | Anonymous requests return empty / denied. Only authenticated **manager** reads compensation and private contact. |
| **Evidence** | Script lines C1, C3 flip VULNERABLE → BLOCKED. |

### C2 — Anonymous read of customer phone numbers

| | |
|--|--|
| **Before** | `GET /customer?select=name,phone_number` works anonymously. |
| **Principle** | Confidentiality, least privilege |
| **Change** | RLS: no anon access to `customer`. Cashier/manager may select full rows. Waiters use `customer_directory` (names only). `phone_hash` (HMAC) added for uniqueness/lookup without relying on plaintext uniqueness alone; `phone_enc` columns reserved for AES via the key service. |
| **After** | Anon cannot read phones. Waiters do not receive phone columns through the directory view. |
| **Evidence** | C2 → BLOCKED. |

### C4 / I7 — World-readable/writable `app_user` (password hashes + role edits)

| | |
|--|--|
| **Before** | Anon can read `password_md5` and `PATCH` a user to `role=manager`. |
| **Principle** | Access control; cryptographic hygiene for stored credentials |
| **Change** | Revoke all API grants on `app_user`; leave table only for the **offline cracking demo**. Real authentication moves to **Supabase Auth** (bcrypt) + `user_profile` role binding. |
| **After** | C4/I7 blocked on the API. Cracking demo uses `password_hash_demo` (MD5 vs bcrypt) offline / SQL editor, not the public API. |
| **Evidence** | C4, I7 → BLOCKED. |

### C5 — `staff_directory` view bypasses RLS

| | |
|--|--|
| **Before** | View selected `salary` with owner rights → salary leak. |
| **Principle** | Secure defaults; defence in depth |
| **Change** | Drop old view; recreate **without** salary/phone/address and with `security_invoker = true` so underlying RLS applies. |
| **After** | View cannot expose compensation. |
| **Evidence** | C5 → BLOCKED. |

### C6 — Traffic not encrypted by our project TLS

| | |
|--|--|
| **Before** | Local API over plain `http://127.0.0.1:54321`. |
| **Principle** | Confidentiality — encryption in transit |
| **Change** | **Local environment:** nginx reverse proxy + certificates from the team’s own CA; redirect HTTP→HTTPS; point tests at https with `CA_CERT`. Hosted Supabase already terminates TLS (provider infra is out of scope per proposal). |
| **After** | Test script C6 reports BLOCKED when `API` is https. |
| **Evidence** | C6 + CA/CRL demo (Alishba). |

### Field encryption at rest (proposal confidentiality)

| | |
|--|--|
| **Before** | Phones/addresses stored plaintext; DB dump exposes them. |
| **Principle** | Encryption at rest; key management |
| **Change** | Sensitive employee fields isolated; `phone_enc` / `address_enc` columns prepared; HMAC `phone_hash` for search. AES key is **not** stored beside the data — held by the signing/key service (Haram / key procedures). |
| **After** | Even with tighter RLS, dump exposure is reduced once the service encrypts writes. Document residual risk if the service is compromised. |
| **Evidence** | Design note + encrypt/decrypt demo; key_registry metadata rows (no key material in DB). |

### Optional MFA (proposal)

| | |
|--|--|
| **Change** | Enable TOTP for the manager account in Supabase Auth (optional Module 1 item). |
| **Principle** | Confidentiality / authentication strength |

---

### I1 — Client-supplied `unit_price`

| | |
|--|--|
| **Before** | Insert order_item with `unit_price: 1` for an expensive dish. |
| **Principle** | Integrity — never trust the client |
| **Change** | `fix_integrity`: `BEFORE INSERT/UPDATE` trigger copies price from `menu_item.price` and recomputes `subtotal`. |
| **After** | Client price ignored; charged amount matches menu. |
| **Evidence** | I1 → BLOCKED (insert may succeed but stored price ≠ 1). |

### I2 — Direct edit of `orders.total_amount`

| | |
|--|--|
| **Before** | `PATCH` total to `0` succeeds. |
| **Principle** | Integrity |
| **Change** | Trigger rejects total changes unless session flag `app.allow_total_sync=on` set by the SECURITY DEFINER sync function. |
| **After** | Client PATCH rejected. |
| **Evidence** | I2 → BLOCKED. |

### I3 — Illegal order status transitions

| | |
|--|--|
| **Before** | Pending → Completed in one step. |
| **Principle** | Integrity / business-rule enforcement |
| **Change** | State machine: Pending→Preparing\|Cancelled; Preparing→Served\|Cancelled; Served→Completed (cashier/manager only). |
| **After** | Illegal jumps raise an exception. |
| **Evidence** | I3 → BLOCKED. |

### I4 — Anonymous / arbitrary DELETE on orders

| | |
|--|--|
| **Before** | `DELETE` removes orders (and items via CASCADE). |
| **Principle** | Integrity, accountability |
| **Change** | `BEFORE DELETE` forbid triggers; `REVOKE DELETE`; cancel via status instead. |
| **After** | Deletes fail. |
| **Evidence** | I4 → BLOCKED. |

### I5 — Arbitrary payment amounts

| | |
|--|--|
| **Before** | Insert payment with `amount: 1` for a large order. |
| **Principle** | Integrity |
| **Change** | Trigger forces `amount = orders.total_amount`; one payment per order; cashier/manager insert only; order must be Served/Completed. |
| **After** | Underpayment via API blocked. |
| **Evidence** | I5 → BLOCKED. |

### I6 / A3 — Unsigned editable reports / backups

| | |
|--|--|
| **Before** | `PATCH daily_report.revenue` with no detection. |
| **Principle** | Integrity, non-repudiation |
| **Change** | `content_sha256` maintained by trigger; `signature` + `key_id` for RSA/ECDSA from signing service; `backup_manifest` for backup hashes/signatures and restore timing fields. |
| **After** | Tampering fails verification when signature checked; manager-only read. |
| **Evidence** | I6 behavioural test + signature verify demo; restore timing for A2/A3. |

### I8 — Dangerous `apply_discount` RPC

| | |
|--|--|
| **Before** | Anon calls RPC with 99% discount; DEFINER without fixed `search_path`. |
| **Principle** | Least privilege; secure coding |
| **Change** | Replace function: manager-only, cap 20%, fixed `search_path=public`, execute granted to `authenticated` only (not `anon`). |
| **After** | Anon 99% call fails. |
| **Evidence** | I8 → BLOCKED. |

### I9 — No audit trail

| | |
|--|--|
| **Before** | Changes leave no trustworthy log. |
| **Principle** | Accountability / integrity |
| **Change** | Append-only `audit_log` with SHA-256 **hash chain** (`prev_hash` / `row_hash`), advisory lock on insert, triggers on orders/items/payments/compensation; `verify_audit_chain()` returns broken id or null. |
| **After** | Edits to log break the chain; manager can read log. |
| **Evidence** | I9 → BLOCKED (log exists); manual tamper test on a row then verifier ≠ null. |

---

### A1 — No rate limiting

| | |
|--|--|
| **Before** | 200-request flood never returns 429. |
| **Principle** | Availability |
| **Change** | **Local environment nginx** `limit_req` + `limit_req_status 429` in front of the API. (Cannot put custom nginx in front of hosted Supabase API; document as local-project control.) |
| **Evidence** | A1 → BLOCKED when testing via nginx. |

### A2 — Backup / restore

| | |
|--|--|
| **Before** | No tested restore path. |
| **Principle** | Availability |
| **Change** | Scheduled encrypted `pg_dump`, restore drill timed against **≤ 30 minutes**, backup age **≤ 24 hours**; record in `backup_manifest`. |
| **Evidence** | Manual timing log in `evidence/`; Maidah owns procedure/policy. |

---

### Password hashing demo

| | |
|--|--|
| **Before** | `app_user` unsalted MD5 cracks instantly. |
| **Principle** | Cryptographic hygiene |
| **Change** | Keep MD5 samples in `password_hash_demo` alongside bcrypt hashes; crack MD5 with hashcat/John; show bcrypt resistance. Production logins: Supabase Auth bcrypt. |
| **Evidence** | Project write-up + timings. |

### PKI / key management (proposal)

| Control | Implementation location |
|---------|-------------------------|
| Root + intermediate CA, server/client certs, CRL | Local OpenSSL setup (Alishba); `cert_register` metadata |
| Key generation, restricted permissions, rotation procedure | Key service + `key_registry` (metadata only, never private key bytes in Postgres) |
| Report/backup signatures | SHA-256 + RSA/ECDSA via signing service; columns on `daily_report` / `backup_manifest` |

---

## 4. How proposal “areas” are implemented

### 4.1 Confidentiality

| Proposal control | Implementation |
|------------------|----------------|
| Login + RBAC via RLS | Supabase Auth + `user_profile` (`manager`/`cashier`/`waiter`/`kitchen`) + policies in `fix_roles_rls` |
| Salary manager-only | `employee_compensation` |
| Staff phone/address restricted | `employee_private` |
| Customer phones restricted | RLS + `customer_directory` for waiters |
| TLS | Hosted TLS (out-of-scope infra) + own CA/nginx in local environment |
| AES at rest | Columns + external key service; HMAC `phone_hash` |
| Optional TOTP | Supabase Auth MFA for manager |

### 4.2 Integrity

| Proposal control | Implementation |
|------------------|----------------|
| Price/total triggers | `fix_integrity` |
| Status rules | State-machine trigger |
| Traceable changes | Hash-chained `audit_log` + verifier |
| Untampered reports | `content_sha256` + signature fields |

### 4.3 Availability

| Proposal control | Implementation |
|------------------|----------------|
| Rate limit | nginx `limit_req` (local) |
| Backup + timed restore | `pg_dump` procedure + `backup_manifest` |

### 4.4 PKI / hashing / passwords / keys

Covered in §3 tables and Module 1 parallel workstreams; DB side provides evidence tables and hooks, crypto ceremonies stay in the local environment where the proposal marks hosting infra out of scope.

---

## 5. Permission matrix (secure RLS)

| Table / object | Anon | Waiter | Kitchen | Cashier | Manager |
|----------------|------|--------|---------|---------|---------|
| `menu_item` | read available | read | read | read | full |
| `orders` / `order_item` | — | create + read own | read; status updates | read; set Completed | full read / manage |
| `customer` | — | names via directory | — | read | full |
| `payment` | — | — | — | create, read | read |
| `employee` | — | limited | limited | limited | full |
| `employee_compensation` | — | — | — | — | full |
| `employee_private` | — | — | — | — | full |
| `audit_log` | — | — | — | — | read |
| `daily_report` / `backup_manifest` | — | — | — | — | read (writes via process/service) |
| `app_user` | no API | no API | no API | no API | no API (SQL editor only) |

---

## 6. Migration map (audit trail of fixes)

| File | Controls addressed |
|------|--------------------|
| `20260101000000_baseline_schema.sql` | Insecure baseline (all W / C / I / A hooks) |
| `20260110000000_fix_roles_rls.sql` | C1–C5, I7, RBAC, column split, view fix, DEFINER trigger prep |
| `20260111000000_fix_integrity.sql` | I1–I5, I8 |
| `20260112000000_fix_audit_crypto.sql` | I6, I9, crypto evidence tables |
| `seed_secure.sql` | Auth users + `user_profile` links |

---

## 7. How to produce before/after evidence

**Before (insecure project or local baseline-only):**

```bash
npx supabase db reset   # local, baseline migration only if testing pure insecure
export ANON_KEY=...
export API=http://127.0.0.1:54321
bash tests/baseline_tests.sh | tee evidence/results_before.txt
```

**After (local with all fix migrations):**

```bash
bash tests/baseline_tests.sh | tee evidence/results_after_secure.txt
```

Hosted Attack Demo UI may illustrate the same IDs but formal report evidence should prefer the scripted local runs (proposal: attacks on local copy).

Also run **authenticated** checks per role (script extension or frontend Attack Demo while logged in) because after RLS, anon-only scripts show BLOCKED even for actions that staff roles should still perform.

---

## 8. Residual risks and scope limits (be honest in the final report)

1. **Insecure hosted demo** remains wipeable via exposed anon key — rebuild from SQL; do not reuse its passwords elsewhere.  
2. **HMAC project key** in SQL (`project-phone-hmac-key-change-me`) is a placeholder — production must use the external key service.  
3. **AES field encryption** is prepared in schema; full protection exists only after the key service encrypts writes.  
4. **nginx rate limit, own CA, CRL, backup timing** are demonstrated locally — not injectable in front of Supabase’s managed edge.  
5. **SQL Editor** in Supabase runs as a privileged role and bypasses RLS — never treat dashboard SQL as an attacker test.  
6. Payment **processing** (cards/PANs) stays out of scope; we only record method/reference.

---

## 9. Module 2 bridge

Each row in §3 becomes an asset/threat/risk entry (NIST SP 800-30): rate **before** using VULNERABLE evidence and **after** using BLOCKED evidence on the 5×5 heat map. Policies to draft: **access control** (from RLS matrix) and **backup** (from A2 procedure). Privacy review: phones and staff contact as personal data; dummy data deleted after the course.

---

## 10. Summary

The insecure database proves the proposal’s findings (no real login, open RLS, client-trusted prices/totals/status, no audit log, weak password storage). The secure project implements the Module 1 controls as layered SQL migrations plus local crypto/availability demos: **RBAC/RLS and data separation for confidentiality**, **triggers and hash-chained audit/signatures for integrity**, and **rate limiting plus tested backups for availability**, with PKI, password hashing, and key management evidenced alongside the schema hooks.
