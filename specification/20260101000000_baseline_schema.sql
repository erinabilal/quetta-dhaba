-- deliberately vulnerable baseline for the Information Security project.
-- Local Supabase + dummy data only.
-- Weaknesses are tagged W1..W12 and matched to fixes in the hardening plan.
-- Security fixes go in later migrations, one per control.

create table restaurant (
    restaurant_id     int           generated always as identity,
    name              varchar(100)  not null,
    address           varchar(255)  not null,
    city              varchar(100)  not null,
    phone_number      varchar(20)   not null,
    opening_time      time          not null,
    closing_time      time          not null,
    owner_name        varchar(100)  not null,
    total_tables      int           not null,
    established_date  date          not null,

    constraint pk_restaurant       primary key (restaurant_id),
    constraint uq_restaurant_phone unique (phone_number),
    constraint chk_closing_time    check (closing_time > opening_time),
    constraint chk_total_tables    check (total_tables > 0)
);

create table menu_item (
    item_id           int           generated always as identity,
    restaurant_id     int           not null,
    item_name         varchar(100)  not null,
    category          varchar(50)   not null,
    price             numeric(8,2)  not null,
    item_desc         text          null,
    is_available      boolean       not null default true,
    preparation_time  int           not null,
    is_spicy          boolean       not null default false,

    constraint pk_menu_item     primary key (item_id),
    constraint fk_menuitem_rest foreign key (restaurant_id)
        references restaurant(restaurant_id) on delete cascade on update cascade,
    constraint chk_price        check (price > 0),
    constraint chk_prep_time    check (preparation_time >= 0)
);

create table customer (
    customer_id       int           generated always as identity,
    name              varchar(100)  not null,
    phone_number      varchar(20)   not null,
    is_regular        boolean       not null default false,
    first_visit_date  date          not null default current_date,

    constraint pk_customer       primary key (customer_id),
    constraint uq_customer_phone unique (phone_number)
);

create table restaurant_table (
    table_id          int           generated always as identity,
    restaurant_id     int           not null,
    table_number      int           not null,
    seating_capacity  int           not null,
    location          varchar(50)   not null,
    is_occupied       boolean       not null default false,

    constraint pk_table        primary key (table_id),
    constraint uq_table_number unique (restaurant_id, table_number),
    constraint fk_table_rest   foreign key (restaurant_id)
        references restaurant(restaurant_id) on delete cascade on update cascade,
    constraint chk_seating_cap check (seating_capacity > 0)
);

create table employee (
    employee_id       int           generated always as identity,
    restaurant_id     int           not null,
    name              varchar(100)  not null,
    role              varchar(50)   not null,
    phone_number      varchar(20)   not null,
    address           varchar(255)  not null,
    salary            numeric(10,2) not null,
    hire_date         date          not null,
    shift             varchar(20)   not null,
    is_active         boolean       not null default true,

    constraint pk_employee       primary key (employee_id),
    constraint uq_employee_phone unique (phone_number),
    constraint fk_employee_rest  foreign key (restaurant_id)
        references restaurant(restaurant_id) on delete cascade on update cascade,
    constraint chk_salary        check (salary >= 0),
    constraint chk_shift         check (shift in ('Morning','Evening','Night','Full-Day'))
);

create table orders (
    order_id          int           generated always as identity,
    customer_id       int           not null,
    table_id          int           not null,
    employee_id       int           not null,
    order_date        date          not null default current_date,
    order_time        time          not null default localtime,
    order_type        varchar(20)   not null,
    total_amount      numeric(10,2) not null default 0.00,
    status            varchar(20)   not null default 'Pending',

    constraint pk_order          primary key (order_id),
    constraint fk_order_customer foreign key (customer_id)
        references customer(customer_id) on delete restrict on update cascade,
    constraint fk_order_table    foreign key (table_id)
        references restaurant_table(table_id) on delete restrict on update cascade,
    constraint fk_order_employee foreign key (employee_id)
        references employee(employee_id) on delete restrict on update cascade,
    constraint chk_order_type    check (order_type in ('Dine-In','Takeaway','Delivery')),
    constraint chk_order_status  check (status in ('Pending','Preparing','Served','Completed','Cancelled')),
    constraint chk_total_amount  check (total_amount >= 0)
);

create table order_item (
    order_item_id     int           generated always as identity,
    order_id          int           not null,
    item_id           int           not null,
    quantity          int           not null,
    unit_price        numeric(8,2)  not null,   -- BASELINE: supplied by the client
    subtotal          numeric(10,2) not null,
    special_notes     text          null,

    constraint pk_order_item      primary key (order_item_id),
    constraint fk_orderitem_order foreign key (order_id)
        references orders(order_id) on delete cascade on update cascade,
    constraint fk_orderitem_menu  foreign key (item_id)
        references menu_item(item_id) on delete restrict on update cascade,
    constraint chk_quantity       check (quantity > 0),
    constraint chk_unit_price     check (unit_price > 0),
    constraint chk_subtotal       check (subtotal > 0)
);

-- ===================== TRIGGERS (MySQL -> plpgsql) =====================
-- NOTE: when RLS is tightened later, the functions that update other tables
-- will need SECURITY DEFINER with "set search_path = public".

-- subtotal = quantity * unit_price (insert and update)
create function fn_orderitem_subtotal() returns trigger
language plpgsql as $$
begin
    new.subtotal := new.quantity * new.unit_price;
    return new;
end $$;

create trigger trg_orderitem_subtotal
before insert or update on order_item
for each row execute function fn_orderitem_subtotal();

-- orders.total_amount = sum of item subtotals (insert, update, delete)
create function fn_sync_order_total() returns trigger
language plpgsql as $$
declare
    oid int := coalesce(new.order_id, old.order_id);
begin
    update orders
       set total_amount = (select coalesce(sum(subtotal), 0)
                             from order_item where order_id = oid)
     where order_id = oid;
    return null;
end $$;

create trigger trg_sync_total
after insert or update or delete on order_item
for each row execute function fn_sync_order_total();

-- mark table occupied when an order is placed
create function fn_table_occupy() returns trigger
language plpgsql as $$
begin
    update restaurant_table set is_occupied = true where table_id = new.table_id;
    return null;
end $$;

create trigger trg_table_occupy_on_order
after insert on orders
for each row execute function fn_table_occupy();

-- release table when the order is Completed or Cancelled
create function fn_table_release() returns trigger
language plpgsql as $$
begin
    if new.status in ('Completed','Cancelled') then
        if not exists (
            select 1 from orders
             where table_id = new.table_id
               and status not in ('Completed','Cancelled')
               and order_id <> new.order_id
        ) then
            update restaurant_table set is_occupied = false where table_id = new.table_id;
        end if;
    end if;
    return null;
end $$;

create trigger trg_table_release_on_status
after update on orders
for each row execute function fn_table_release();

-- ========================== INDEXES ==========================
create index idx_menuitem_restaurant on menu_item        (restaurant_id);
create index idx_table_restaurant    on restaurant_table (restaurant_id);
create index idx_employee_restaurant on employee         (restaurant_id);
create index idx_order_customer      on orders           (customer_id);
create index idx_order_table         on orders           (table_id);
create index idx_order_employee      on orders           (employee_id);
create index idx_orderitem_order     on order_item       (order_id);
create index idx_orderitem_item      on order_item       (item_id);

-- ===== Extra tables, view and function used by the security tests =====

-- W3: login table with unsalted MD5 hashes (for the password cracking demo)
create table app_user (
    user_id      int          generated always as identity primary key,
    username     varchar(50)  not null unique,
    role         varchar(20)  not null check (role in ('manager','cashier','waiter','kitchen')),
    password_md5 char(32)     not null,
    employee_id  int          references employee(employee_id)
);

-- W8: payments - amount and status come from the client, rows can be deleted
create table payment (
    payment_id  int           generated always as identity primary key,
    order_id    int           not null references orders(order_id),
    amount      numeric(10,2) not null check (amount > 0),
    method      varchar(20)   not null default 'cash' check (method in ('cash','card','online')),
    status      varchar(20)   not null default 'Paid',
    received_by int           references employee(employee_id),
    reference   varchar(100),
    paid_at     timestamptz   not null default now()
);

-- W12: daily revenue report with no hash or signature
create table daily_report (
    report_id   int           generated always as identity primary key,
    report_date date          not null unique,
    revenue     numeric(12,2) not null,
    order_count int           not null,
    created_at  timestamptz   not null default now()
);

-- W10: view runs with its owner's rights, so it bypasses RLS and exposes salary
create view staff_directory as
    select employee_id, name, role, shift, salary, phone_number, address
      from employee;

-- W9: callable by anyone, no role check, no limit on the discount,
--     SECURITY DEFINER without a fixed search_path
create function apply_discount(p_order_id int, p_percent numeric)
returns numeric
language plpgsql
security definer
as $$
declare new_total numeric;
begin
    update orders
       set total_amount = round(total_amount * (1 - p_percent / 100), 2)
     where order_id = p_order_id
    returning total_amount into new_total;
    return new_total;
end $$;

-- Open access, same as the baseline tables
grant all on app_user, payment, daily_report, staff_directory to anon, authenticated;
grant execute on function apply_discount(int, numeric) to anon, authenticated;

-- ============ BASELINE weakness (W1): RLS on, but everyone can do everything ============
do $$
declare t text;
begin
  foreach t in array array['restaurant','menu_item','customer','restaurant_table',
                           'employee','orders','order_item',
                           'app_user','payment','daily_report']
  loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "baseline_open" on %I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;
