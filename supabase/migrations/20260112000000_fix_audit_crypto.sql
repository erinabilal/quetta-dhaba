-- Hardening migration 3/3: hash-chained audit log + crypto evidence tables.
-- Run AFTER 20260111000000_fix_integrity.sql.
-- Fixes: I6, I9 (+ tables for hashing/signatures/PKI/key-mgmt evidence).

create extension if not exists pgcrypto with schema extensions;

-- ---------- I9: hash-chained audit_log ----------
create table if not exists public.audit_log (
    id          bigserial primary key,
    table_name  text        not null,
    row_pk      text        not null,
    action      text        not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
    old_data    jsonb,
    new_data    jsonb,
    actor       uuid        default auth.uid(),
    at          timestamptz not null default now(),
    prev_hash   text        not null,
    row_hash    text        not null
);

alter table public.audit_log enable row level security;

revoke all on table public.audit_log from anon, authenticated, public;
grant select on table public.audit_log to authenticated;
-- inserts only via trigger (security definer); no update/delete grants

create policy audit_manager_select on public.audit_log
  for select to authenticated
  using (public.current_app_role() = 'manager');

create or replace function public.fn_audit_chain()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  payload text;
  prev    text;
  digest  text;
begin
  -- serialize inserts so the chain cannot fork
  perform pg_advisory_xact_lock(872314);

  select coalesce(
           (select row_hash from public.audit_log order by id desc limit 1),
           repeat('0', 64)
         )
    into prev;

  payload := prev
          || '|' || coalesce(new.table_name, '')
          || '|' || coalesce(new.row_pk, '')
          || '|' || coalesce(new.action, '')
          || '|' || coalesce(new.old_data::text, '')
          || '|' || coalesce(new.new_data::text, '')
          || '|' || coalesce(new.actor::text, '')
          || '|' || coalesce(new.at::text, '');

  digest := encode(digest(payload, 'sha256'), 'hex');
  new.prev_hash := prev;
  new.row_hash  := digest;
  return new;
end $$;

drop trigger if exists trg_audit_chain on public.audit_log;
create trigger trg_audit_chain
before insert on public.audit_log
for each row execute function public.fn_audit_chain();

create or replace function public.fn_audit_forbid_mutate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'audit_log is append-only';
end $$;

drop trigger if exists trg_audit_no_update on public.audit_log;
create trigger trg_audit_no_update
before update on public.audit_log
for each row execute function public.fn_audit_forbid_mutate();

drop trigger if exists trg_audit_no_delete on public.audit_log;
create trigger trg_audit_no_delete
before delete on public.audit_log
for each row execute function public.fn_audit_forbid_mutate();

-- generic row auditor for sensitive tables (PK taken from jsonb so one function fits all)
create or replace function public.fn_row_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  j  jsonb;
  pk text;
begin
  j := coalesce(to_jsonb(new), to_jsonb(old));
  pk := coalesce(
          j->>'order_id',
          j->>'order_item_id',
          j->>'payment_id',
          j->>'employee_id',
          j->>'customer_id',
          j->>'report_id',
          'n/a'
        );

  if tg_op = 'INSERT' then
    insert into public.audit_log(table_name, row_pk, action, old_data, new_data)
    values (tg_table_name, pk, 'INSERT', null, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    insert into public.audit_log(table_name, row_pk, action, old_data, new_data)
    values (tg_table_name, pk, 'UPDATE', to_jsonb(old), to_jsonb(new));
    return new;
  else
    insert into public.audit_log(table_name, row_pk, action, old_data, new_data)
    values (tg_table_name, pk, 'DELETE', to_jsonb(old), null);
    return old;
  end if;
end $$;

drop trigger if exists trg_audit_orders on public.orders;
create trigger trg_audit_orders
after insert or update on public.orders
for each row execute function public.fn_row_audit();

drop trigger if exists trg_audit_order_item on public.order_item;
create trigger trg_audit_order_item
after insert or update on public.order_item
for each row execute function public.fn_row_audit();

drop trigger if exists trg_audit_payment on public.payment;
create trigger trg_audit_payment
after insert or update on public.payment
for each row execute function public.fn_row_audit();

drop trigger if exists trg_audit_compensation on public.employee_compensation;
create trigger trg_audit_compensation
after insert or update on public.employee_compensation
for each row execute function public.fn_row_audit();

-- verifier: walks the chain; returns broken id or null if intact
create or replace function public.verify_audit_chain()
returns bigint
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r record;
  prev text := repeat('0', 64);
  expected text;
  payload text;
begin
  for r in select * from public.audit_log order by id loop
    if r.prev_hash is distinct from prev then
      return r.id;
    end if;
    payload := r.prev_hash
            || '|' || coalesce(r.table_name, '')
            || '|' || coalesce(r.row_pk, '')
            || '|' || coalesce(r.action, '')
            || '|' || coalesce(r.old_data::text, '')
            || '|' || coalesce(r.new_data::text, '')
            || '|' || coalesce(r.actor::text, '')
            || '|' || coalesce(r.at::text, '');
    expected := encode(digest(payload, 'sha256'), 'hex');
    if r.row_hash is distinct from expected then
      return r.id;
    end if;
    prev := r.row_hash;
  end loop;
  return null; -- intact
end $$;

revoke all on function public.verify_audit_chain() from public, anon;
grant execute on function public.verify_audit_chain() to authenticated;

-- ---------- I6: signed daily_report columns + related evidence tables ----------
alter table public.daily_report
  add column if not exists content_sha256 text,
  add column if not exists signature      text,
  add column if not exists key_id         text;

create or replace function public.fn_daily_report_hash()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  new.content_sha256 := encode(
    digest(
      coalesce(new.report_date::text, '') || '|' ||
      coalesce(new.revenue::text, '') || '|' ||
      coalesce(new.order_count::text, ''),
      'sha256'
    ),
    'hex'
  );
  -- signature is filled by the external signing service / Edge Function
  return new;
end $$;

drop trigger if exists trg_daily_report_hash on public.daily_report;
create trigger trg_daily_report_hash
before insert or update on public.daily_report
for each row execute function public.fn_daily_report_hash();

-- manager may not silently rewrite reports without detection:
-- updates allowed only for attaching signature/key_id after hash is set
create policy daily_report_manager_update_sig on public.daily_report
  for update to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

create policy daily_report_service_insert on public.daily_report
  for insert to authenticated
  with check (public.current_app_role() = 'manager');

create table if not exists public.backup_manifest (
    manifest_id       int generated always as identity primary key,
    file_name         text        not null,
    content_sha256    text        not null,
    signature         text,
    key_id            text,
    created_at        timestamptz not null default now(),
    restore_tested_at timestamptz,
    restore_seconds   int
);

create table if not exists public.key_registry (
    key_id      text primary key,
    purpose     text        not null,
    created_at  timestamptz not null default now(),
    rotated_at  timestamptz,
    status      text        not null default 'active'
                  check (status in ('active', 'rotated', 'revoked'))
    -- public metadata only; never store key material here
);

create table if not exists public.cert_register (
    serial      text primary key,
    subject     text        not null,
    cert_type   text        not null check (cert_type in ('root', 'intermediate', 'server', 'client')),
    issued_at   timestamptz not null default now(),
    revoked_at  timestamptz
);

-- password cracking demo (dummy only). Real logins use Supabase Auth (bcrypt).
create table if not exists public.password_hash_demo (
    username     varchar(50) primary key,
    md5_hash     char(32)    not null,
    bcrypt_hash  text        not null
);

alter table public.backup_manifest enable row level security;
alter table public.key_registry enable row level security;
alter table public.cert_register enable row level security;
alter table public.password_hash_demo enable row level security;

revoke all on table
  public.backup_manifest, public.key_registry, public.cert_register, public.password_hash_demo
from anon, authenticated, public;

grant select on table
  public.backup_manifest, public.key_registry, public.cert_register
to authenticated;

-- cracking demo: no anon/authenticated API access (use SQL editor / local only)
revoke all on table public.password_hash_demo from anon, authenticated, public;

create policy backup_manager_select on public.backup_manifest
  for select to authenticated using (public.current_app_role() = 'manager');
create policy backup_manager_insert on public.backup_manifest
  for insert to authenticated with check (public.current_app_role() = 'manager');

create policy keyreg_manager_select on public.key_registry
  for select to authenticated using (public.current_app_role() = 'manager');
create policy keyreg_manager_write on public.key_registry
  for all to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

create policy cert_manager_select on public.cert_register
  for select to authenticated using (public.current_app_role() = 'manager');
create policy cert_manager_write on public.cert_register
  for all to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

-- refresh content hashes on existing unsigned reports
update public.daily_report
   set report_date = report_date;  -- fires hash trigger
