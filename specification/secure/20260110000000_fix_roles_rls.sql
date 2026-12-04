-- Hardening migration 1/3: roles, sensitive-column split, real RLS.
-- Run AFTER 20260101000000_baseline_schema.sql (+ seed.sql for data move).
-- Fixes: C1, C2, C3, C4, C5, I7 (access control / confidentiality).

create extension if not exists pgcrypto with schema extensions;

-- ---------- user_profile (links auth.users -> employee + role) ----------
do $$ begin
  create type public.app_role as enum ('manager', 'cashier', 'waiter', 'kitchen');
exception when duplicate_object then null;
end $$;

create table if not exists public.user_profile (
    user_id      uuid primary key references auth.users(id) on delete cascade,
    employee_id  int          not null references public.employee(employee_id),
    role         public.app_role not null,
    is_active    boolean      not null default true,
    created_at   timestamptz  not null default now(),
    constraint uq_user_profile_employee unique (employee_id)
);

alter table public.user_profile enable row level security;

-- ---------- helpers: current caller's app role / employee ----------
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role::text
    from public.user_profile
   where user_id = auth.uid()
     and is_active = true
$$;

create or replace function public.current_employee_id()
returns int
language sql
stable
security definer
set search_path = public
as $$
  select employee_id
    from public.user_profile
   where user_id = auth.uid()
     and is_active = true
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_profile
     where user_id = auth.uid() and is_active = true
  )
$$;

-- ---------- split salary / contact out of employee (RLS is row-level) ----------
create table public.employee_compensation (
    employee_id  int primary key references public.employee(employee_id) on delete cascade,
    salary       numeric(10,2) not null check (salary >= 0),
    updated_at   timestamptz not null default now()
);

create table public.employee_private (
    employee_id    int primary key references public.employee(employee_id) on delete cascade,
    phone_number   varchar(20)  not null,
    address        varchar(255) not null,
    -- ciphertext columns for the key/signing service (AES). Filled later; RLS is the immediate control.
    phone_enc      bytea,
    address_enc    bytea,
    updated_at     timestamptz not null default now(),
    constraint uq_employee_private_phone unique (phone_number)
);

-- move existing data before dropping columns
insert into public.employee_compensation (employee_id, salary)
select employee_id, salary from public.employee
on conflict (employee_id) do nothing;

insert into public.employee_private (employee_id, phone_number, address)
select employee_id, phone_number, address from public.employee
on conflict (employee_id) do nothing;

-- baseline staff_directory selects salary/phone/address — drop it before the columns
drop view if exists public.staff_directory;

alter table public.employee drop constraint if exists uq_employee_phone;
alter table public.employee drop constraint if exists chk_salary;
alter table public.employee
    drop column if exists salary,
    drop column if exists phone_number,
    drop column if exists address;

-- customer: searchable HMAC/hash so UNIQUE still works after encryption
alter table public.customer
    add column if not exists phone_hash text;

-- project-only HMAC key placeholder. Real deployments put the key in the signing service.
-- Unique lookups use phone_hash; plaintext phone stays manager/cashier-only via RLS until encrypted.
update public.customer
   set phone_hash = encode(
         extensions.hmac(
           convert_to(phone_number, 'utf8'),
           convert_to('project-phone-hmac-key-change-me', 'utf8'),
           'sha256'
         ),
         'hex'
       )
 where phone_hash is null;

alter table public.customer
    alter column phone_hash set not null;

alter table public.customer drop constraint if exists uq_customer_phone;
alter table public.customer
    add constraint uq_customer_phone_hash unique (phone_hash);

create or replace function public.fn_customer_phone_hash()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if new.phone_number is not null then
    new.phone_hash := encode(
      extensions.hmac(
        convert_to(new.phone_number, 'utf8'),
        convert_to('project-phone-hmac-key-change-me', 'utf8'),
        'sha256'
      ),
      'hex'
    );
  end if;
  return new;
end $$;

drop trigger if exists trg_customer_phone_hash on public.customer;
create trigger trg_customer_phone_hash
before insert or update of phone_number on public.customer
for each row execute function public.fn_customer_phone_hash();

-- waiter-safe customer names (no phones).
-- security_invoker=false so the view runs as owner: waiters see names without a
-- SELECT policy on customer.phone_number (RLS cannot hide columns by itself).
drop view if exists public.customer_directory;
create view public.customer_directory
with (security_invoker = false)
as
  select customer_id, name, is_regular, first_visit_date
    from public.customer;

-- staff directory: no salary / private contact; invoker so RLS on employee still applies
drop view if exists public.staff_directory;
create view public.staff_directory
with (security_invoker = true)
as
  select employee_id, name, role, shift, is_active
    from public.employee;

-- ---------- harden existing trigger functions so they still work under RLS ----------
create or replace function public.fn_sync_order_total()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    oid int := coalesce(new.order_id, old.order_id);
begin
    perform set_config('app.allow_total_sync', 'on', true);
    update public.orders
       set total_amount = (select coalesce(sum(subtotal), 0)
                             from public.order_item where order_id = oid)
     where order_id = oid;
    perform set_config('app.allow_total_sync', 'off', true);
    return null;
end $$;

create or replace function public.fn_table_occupy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    update public.restaurant_table set is_occupied = true where table_id = new.table_id;
    return null;
end $$;

create or replace function public.fn_table_release()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    if new.status in ('Completed','Cancelled') then
        if not exists (
            select 1 from public.orders
             where table_id = new.table_id
               and status not in ('Completed','Cancelled')
               and order_id <> new.order_id
        ) then
            update public.restaurant_table set is_occupied = false where table_id = new.table_id;
        end if;
    end if;
    return null;
end $$;

-- ---------- drop open baseline policies ----------
do $$
declare t text;
begin
  foreach t in array array[
    'restaurant','menu_item','customer','restaurant_table',
    'employee','orders','order_item','app_user','payment','daily_report'
  ]
  loop
    execute format('drop policy if exists "baseline_open" on %I', t);
  end loop;
end $$;

alter table public.employee_compensation enable row level security;
alter table public.employee_private enable row level security;

-- ---------- table grants: anon almost nothing; authenticated uses RLS ----------
revoke all on table
  public.restaurant, public.menu_item, public.customer, public.restaurant_table,
  public.employee, public.orders, public.order_item,
  public.app_user, public.payment, public.daily_report,
  public.user_profile, public.employee_compensation, public.employee_private,
  public.customer_directory, public.staff_directory
from anon, authenticated, public;

-- menu: anonymous may read available items only (policy below)
grant select on public.menu_item to anon;
grant select, insert, update on public.menu_item to authenticated;

grant select on public.restaurant, public.restaurant_table to authenticated;
grant select, insert, update on public.restaurant, public.restaurant_table to authenticated;

grant select on public.customer_directory to authenticated;
grant select, insert, update on public.customer to authenticated;

grant select on public.staff_directory to authenticated;
grant select, insert, update on public.employee to authenticated;
grant select, insert, update on public.employee_compensation, public.employee_private to authenticated;

grant select, insert, update on public.orders, public.order_item to authenticated;
-- deletes revoked at grant level (I4); cancel via status instead
revoke delete on public.orders, public.order_item, public.payment from anon, authenticated;

grant select, insert on public.payment to authenticated;
grant select on public.daily_report to authenticated;
grant select on public.user_profile to authenticated;

-- app_user stays for the cracking demo only: no API access
revoke all on table public.app_user from anon, authenticated, public;

revoke execute on function public.apply_discount(int, numeric) from anon, authenticated, public;

-- ---------- RLS policies (permission matrix) ----------

-- user_profile: users read own row; manager reads all
create policy user_profile_self_select on public.user_profile
  for select to authenticated
  using (user_id = auth.uid() or public.current_app_role() = 'manager');

create policy user_profile_manager_write on public.user_profile
  for all to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

-- menu_item
create policy menu_anon_read_available on public.menu_item
  for select to anon
  using (is_available = true);

create policy menu_staff_read on public.menu_item
  for select to authenticated
  using (public.is_staff());

create policy menu_manager_write on public.menu_item
  for all to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

-- restaurant / tables: staff read; manager write
create policy restaurant_staff_read on public.restaurant
  for select to authenticated using (public.is_staff());
create policy restaurant_manager_write on public.restaurant
  for all to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

create policy tables_staff_read on public.restaurant_table
  for select to authenticated using (public.is_staff());
create policy tables_manager_write on public.restaurant_table
  for all to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

-- customer: cashier/manager full; waiters use customer_directory view only
create policy customer_cashier_manager_select on public.customer
  for select to authenticated
  using (public.current_app_role() in ('cashier', 'manager'));

create policy customer_cashier_manager_write on public.customer
  for insert to authenticated
  with check (public.current_app_role() in ('cashier', 'manager', 'waiter'));

create policy customer_manager_update on public.customer
  for update to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

-- employee public fields: manager only (staff use staff_directory)
create policy employee_manager_all on public.employee
  for all to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

create policy employee_staff_read_self_roster on public.employee
  for select to authenticated
  using (
    public.current_app_role() = 'manager'
    or employee_id = public.current_employee_id()
  );

-- salary: manager only
create policy compensation_manager_all on public.employee_compensation
  for all to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

-- private contact: manager only
create policy private_manager_all on public.employee_private
  for all to authenticated
  using (public.current_app_role() = 'manager')
  with check (public.current_app_role() = 'manager');

-- orders
create policy orders_waiter_insert on public.orders
  for insert to authenticated
  with check (
    public.current_app_role() in ('waiter', 'manager')
    and employee_id = coalesce(public.current_employee_id(), employee_id)
  );

create policy orders_waiter_select_own on public.orders
  for select to authenticated
  using (
    public.current_app_role() = 'manager'
    or public.current_app_role() in ('kitchen', 'cashier')
    or (public.current_app_role() = 'waiter' and employee_id = public.current_employee_id())
  );

create policy orders_kitchen_update_status on public.orders
  for update to authenticated
  using (public.current_app_role() in ('kitchen', 'cashier', 'manager', 'waiter'))
  with check (public.current_app_role() in ('kitchen', 'cashier', 'manager', 'waiter'));

-- order_item
create policy order_item_select on public.order_item
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
       where o.order_id = order_item.order_id
         and (
           public.current_app_role() = 'manager'
           or public.current_app_role() in ('kitchen', 'cashier')
           or (public.current_app_role() = 'waiter' and o.employee_id = public.current_employee_id())
         )
    )
  );

create policy order_item_waiter_insert on public.order_item
  for insert to authenticated
  with check (
    public.current_app_role() in ('waiter', 'manager')
    and exists (
      select 1 from public.orders o
       where o.order_id = order_id
         and (public.current_app_role() = 'manager'
              or o.employee_id = public.current_employee_id())
    )
  );

create policy order_item_manager_update on public.order_item
  for update to authenticated
  using (public.current_app_role() in ('waiter', 'manager'))
  with check (public.current_app_role() in ('waiter', 'manager'));

-- payment: cashier create/read; manager read
create policy payment_cashier_insert on public.payment
  for insert to authenticated
  with check (public.current_app_role() in ('cashier', 'manager'));

create policy payment_cashier_manager_select on public.payment
  for select to authenticated
  using (public.current_app_role() in ('cashier', 'manager'));

-- daily_report: manager read (writes via service / later migration)
create policy daily_report_manager_select on public.daily_report
  for select to authenticated
  using (public.current_app_role() = 'manager');

-- no policies on app_user => deny all via RLS (still enabled)
