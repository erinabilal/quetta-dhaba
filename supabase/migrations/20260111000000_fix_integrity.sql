-- Hardening migration 2/3: integrity triggers, payment rules, discount lockdown.
-- Run AFTER 20260110000000_fix_roles_rls.sql.
-- Fixes: I1, I2, I3, I4, I5, I8.

-- ---------- I1: unit_price always copied from menu_item.price ----------
create or replace function public.fn_orderitem_subtotal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  menu_price numeric(8,2);
begin
  select price into menu_price from public.menu_item where item_id = new.item_id;
  if menu_price is null then
    raise exception 'menu item % not found', new.item_id;
  end if;
  new.unit_price := menu_price;                       -- ignore client price
  new.subtotal   := new.quantity * new.unit_price;
  return new;
end $$;

-- ---------- I2: block direct edits to orders.total_amount ----------
create or replace function public.fn_block_total_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and new.total_amount is distinct from old.total_amount
     and current_setting('app.allow_total_sync', true) is distinct from 'on' then
    raise exception 'orders.total_amount is computed by trigger and cannot be set by clients';
  end if;
  return new;
end $$;

drop trigger if exists trg_block_total_edit on public.orders;
create trigger trg_block_total_edit
before update on public.orders
for each row execute function public.fn_block_total_edit();

-- keep sync function using the allow flag (also redefined in migration 1)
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

-- ---------- I3: order status state machine ----------
-- Pending -> Preparing | Cancelled
-- Preparing -> Served | Cancelled
-- Served -> Completed
-- Completed / Cancelled -> (terminal)
create or replace function public.fn_order_status_machine()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if old.status = 'Pending' and new.status in ('Preparing', 'Cancelled') then
    return new;
  elsif old.status = 'Preparing' and new.status in ('Served', 'Cancelled') then
    return new;
  elsif old.status = 'Served' and new.status = 'Completed' then
    -- only cashier or manager may mark Completed
    if public.current_app_role() not in ('cashier', 'manager')
       and current_setting('app.bypass_status_role', true) is distinct from 'on' then
      raise exception 'only cashier or manager may set status Completed';
    end if;
    return new;
  elsif old.status in ('Completed', 'Cancelled') then
    raise exception 'order % is %, status cannot change', old.order_id, old.status;
  else
    raise exception 'illegal status transition: % -> %', old.status, new.status;
  end if;
end $$;

drop trigger if exists trg_order_status_machine on public.orders;
create trigger trg_order_status_machine
before update of status on public.orders
for each row execute function public.fn_order_status_machine();

-- waiters/kitchen should not jump Pending -> Completed (covered above)

-- ---------- I4: block DELETE on orders / order_item / payment ----------
create or replace function public.fn_forbid_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'deletes are forbidden on %; cancel orders via status instead', tg_table_name;
end $$;

drop trigger if exists trg_forbid_delete_orders on public.orders;
create trigger trg_forbid_delete_orders
before delete on public.orders
for each row execute function public.fn_forbid_delete();

drop trigger if exists trg_forbid_delete_order_item on public.order_item;
create trigger trg_forbid_delete_order_item
before delete on public.order_item
for each row execute function public.fn_forbid_delete();

drop trigger if exists trg_forbid_delete_payment on public.payment;
create trigger trg_forbid_delete_payment
before delete on public.payment
for each row execute function public.fn_forbid_delete();

revoke delete on table public.orders, public.order_item, public.payment
  from anon, authenticated, public;

-- ---------- I5: payment amount forced to order total; one payment per order ----------
alter table public.payment
  drop constraint if exists payment_order_id_key;

do $$ begin
  alter table public.payment add constraint payment_one_per_order unique (order_id);
exception when duplicate_object then null;
end $$;

create or replace function public.fn_payment_force_amount()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  due numeric(10,2);
  st  text;
begin
  select total_amount, status into due, st
    from public.orders where order_id = new.order_id;

  if due is null then
    raise exception 'order % not found', new.order_id;
  end if;
  if st not in ('Served', 'Completed') then
    raise exception 'order % must be Served before payment (status=%)', new.order_id, st;
  end if;
  if due <= 0 then
    raise exception 'order % has no payable total', new.order_id;
  end if;

  new.amount := due;                -- ignore client amount
  new.status := 'Paid';
  if new.received_by is null then
    new.received_by := public.current_employee_id();
  end if;
  return new;
end $$;

drop trigger if exists trg_payment_force_amount on public.payment;
create trigger trg_payment_force_amount
before insert on public.payment
for each row execute function public.fn_payment_force_amount();

-- block client updates that change payment amount
create or replace function public.fn_payment_immutable()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.amount is distinct from old.amount
     or new.order_id is distinct from old.order_id then
    raise exception 'payment rows are immutable after insert';
  end if;
  return new;
end $$;

drop trigger if exists trg_payment_immutable on public.payment;
create trigger trg_payment_immutable
before update on public.payment
for each row execute function public.fn_payment_immutable();

-- ---------- I8: replace apply_discount with a locked-down version ----------
drop function if exists public.apply_discount(int, numeric);

create or replace function public.apply_discount(p_order_id int, p_percent numeric)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  new_total numeric;
  role text := public.current_app_role();
begin
  if role is distinct from 'manager' then
    raise exception 'only managers may apply discounts';
  end if;
  if p_percent is null or p_percent <= 0 or p_percent > 20 then
    raise exception 'discount percent must be between 0 and 20';
  end if;

  perform set_config('app.allow_total_sync', 'on', true);
  update public.orders
     set total_amount = round(total_amount * (1 - p_percent / 100), 2)
   where order_id = p_order_id
     and status in ('Pending', 'Preparing', 'Served')
  returning total_amount into new_total;
  perform set_config('app.allow_total_sync', 'off', true);

  if new_total is null then
    raise exception 'order % not found or not discountable', p_order_id;
  end if;
  return new_total;
end $$;

revoke all on function public.apply_discount(int, numeric) from public, anon;
grant execute on function public.apply_discount(int, numeric) to authenticated;

-- ---------- set employee_id on new orders from the logged-in profile ----------
create or replace function public.fn_orders_set_employee()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  eid int := public.current_employee_id();
begin
  if eid is not null then
    new.employee_id := eid;
  end if;
  return new;
end $$;

drop trigger if exists trg_orders_set_employee on public.orders;
create trigger trg_orders_set_employee
before insert on public.orders
for each row execute function public.fn_orders_set_employee();
