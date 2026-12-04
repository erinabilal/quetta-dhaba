-- Seed data from DATA_INSERTION.txt, converted for Postgres (# comments -> --).
-- Changed for the "dummy data only" rule in the proposal:
--   * restaurant phone replaced with a dummy number
--   * the three team members' customer rows now use dummy names and numbers
-- Everything else is kept exactly as you wrote it.

-- Restaurant
insert into restaurant
    (name, address, city, phone_number, opening_time, closing_time,
     owner_name, total_tables, established_date)
values
    ('Quetta Darbar Cafe', '2 Malik Haroon St, MPCHS H-13', 'Islamabad',
     '03000000000', '07:00:00', '23:00:00',
     'Haji Noor Muhammad', 12, '2000-03-15');

-- Menu items
insert into menu_item
    (restaurant_id, item_name, category, price, item_desc,
     is_available, preparation_time, is_spicy)
values
    (1, 'Nihari',           'Main Course', 380.00, 'Slow-cooked beef shank stew served with naan',            true,  45, true),
    (1, 'Paye',             'Main Course', 350.00, 'Trotters curry, a Quetta speciality',                     true,  60, true),
    (1, 'Chapli Kebab',     'Starters',    180.00, 'Minced beef patty with coriander and pomegranate seeds',  true,  15, true),
    (1, 'tea',              'Beverages',    70.00, 'Aromatic beverage produced by infusing fresh leaves in milk', true, 12, false),
    (1, 'Karahi Gosht',     'Main Course', 620.00, 'Tomato-based mutton karahi',                              true,  35, true),
    (1, 'Daal Mash',        'Sides',       300.00, 'Creamy white lentils tempered with ghee',                 true,  20, false),
    (1, 'Naan',             'Bread',        50.00, 'Freshly baked clay-oven naan',                            true,   5, false),
    (1, 'Roghni Naan',      'Bread',        50.00, 'Sesame-topped buttered naan',                             true,   7, false),
    (1, 'Lassi (Sweet)',    'Beverages',   216.00, 'Chilled sweet yoghurt drink',                             true,   3, false),
    (1, 'Lassi (Salty)',    'Beverages',   216.00, 'Chilled salted yoghurt drink',                            true,   3, false),
    (1, 'Qehwa',            'Beverages',    90.00, 'Green tea with cardamom and saffron',                     true,   5, false),
    (1, 'Gulab Jamun',      'Desserts',    100.00, '3-piece syrup-soaked milk dumplings',                     true,   5, false),
    (1, 'Brain Masala',     'Main Course', 320.00, 'Spiced goat brain fry',                                   false, 25, true),  -- currently unavailable
    (1, 'Aloo Gosht',       'Main Course', 550.00, 'Potato and mutton curry',                                 true,  30, true),
    (1, 'Aloo paratha',     'Main Course', 300.00, 'Fresh paratha with seasoned aloo, shallow fried to perfection', true, 20, false),
    (1, 'Half fried egg',   'Sides',        89.10, 'Egg fried sunny side up',                                 true,   5, false),
    (1, 'Omelette',         'Sides',        99.00, 'Eggs whisked and pan cooked for a soft texture',          true,   7, false),
    (1, 'Chocolate paratha','Sides',       378.00, 'Soft flaky paratha filled with rich melted chocolate, cooked to golden perfection', true, 17, false),
    (1, 'Lachha paratha',   'Sides',       135.00, 'Crispy, flaky, multi-layered paratha',                    true,  10, false),
    (1, 'Malayi paratha',   'Sides',       306.00, 'freshly made paratha stuffed with cream inside',          true,  20, false);

-- Customers
insert into customer (name, phone_number, is_regular, first_visit_date)
values
    ('Ahmed Raza',      '0300-1234567', true,  '2021-06-10'),
    ('Sara Khan',       '0301-9876543', true,  '2022-01-22'),
    ('Bilal Hussain',   '0311-5554433', false, '2024-08-05'),
    ('Fatima Malik',    '0333-7772211', true,  '2020-11-30'),
    ('Usman Tariq',     '0321-4445566', false, '2024-11-15'),
    ('Nadia Siddiqui',  '0345-6667788', true,  '2019-04-03'),
    ('Hamid Sheikh',    '0312-3334455', false, '2025-01-07'),
    ('Zara Baig',       '0322-8889900', false, '2025-02-18'),
    ('Test Customer A', '03000000001', false, '2026-02-18'),
    ('Test Customer B', '03000000002', false, '2025-04-18'),
    ('Test Customer C', '03000000003', true,  '2025-07-06');

-- Tables
insert into restaurant_table
    (restaurant_id, table_number, seating_capacity, location, is_occupied)
values
    (1,  1, 4, 'Indoor',  false),
    (1,  2, 4, 'Indoor',  false),
    (1,  3, 6, 'Indoor',  false),
    (1,  4, 6, 'Indoor',  false),
    (1,  5, 2, 'Indoor',  false),
    (1,  6, 8, 'Indoor',  false),
    (1,  7, 4, 'Outdoor', false),
    (1,  8, 4, 'Outdoor', false),
    (1,  9, 6, 'Outdoor', false),
    (1, 10, 6, 'Outdoor', false),
    (1, 11, 2, 'Outdoor', false),
    (1, 12, 8, 'Outdoor', false);

-- Employees
insert into employee
    (restaurant_id, name, role, phone_number, address,
     salary, hire_date, shift, is_active)
values
    (1, 'Ghulam Mustafa',  'Manager',        '0300-1111111', 'House 5, Block A, Gulshan',  15000.00, '2010-03-01', 'Full-Day', true),
    (1, 'Tariq Mehmood',   'Head Chef',      '0300-2222222', 'House 12, PECHS, Karachi',   10000.00, '2012-07-15', 'Morning',  true),
    (1, 'Imran Baloch',    'Chef',           '0311-3333333', 'Flat 3, Liaquatabad',        10000.00, '2015-02-20', 'Evening',  true),
    (1, 'Salman Khan',     'Waiter',         '0321-4444444', 'Room 7, Orangi Town',         6000.00, '2018-09-10', 'Morning',  true),
    (1, 'Aqeel Ahmed',     'Waiter',         '0333-5555555', 'House 9, Korangi',            6000.00, '2019-04-05', 'Evening',  true),
    (1, 'Danish Ali',      'Waiter',         '0312-6666666', 'Plot 2, Landhi',              6000.00, '2020-01-12', 'Morning',  true),
    (1, 'Waseem Akram',    'Cashier',        '0345-7777777', 'House 4, North Karachi',      5000.00, '2017-06-01', 'Full-Day', true),
    (1, 'Naveed Iqbal',    'Kitchen Helper', '0300-8888888', 'Flat 11, Surjani Town',       6000.00, '2021-03-22', 'Morning',  true),
    (1, 'Rizwan Ul Haq',   'Kitchen Helper', '0301-9999999', 'House 6, Malir',              6500.00, '2022-08-14', 'Evening',  true),
    (1, 'Sabir Hussain',   'Cleaner',        '0311-0000111', 'Room 3, Baldia Town',         5000.00, '2023-05-01', 'Morning',  false); -- no longer active

-- Orders (total_amount is filled in by the trigger when items are inserted)
insert into orders
    (customer_id, table_id, employee_id, order_date, order_time, order_type, status)
values
    (1, 3,  4, '2025-04-10', '12:30:00', 'Dine-In',  'Completed'),  -- order 1
    (2, 7,  5, '2025-04-10', '13:15:00', 'Dine-In',  'Completed'),  -- order 2
    (3, 1,  4, '2025-04-11', '19:00:00', 'Dine-In',  'Completed'),  -- order 3
    (4, 12, 6, '2025-04-12', '20:30:00', 'Dine-In',  'Completed'),  -- order 4
    (5, 5,  5, '2025-04-13', '09:00:00', 'Takeaway', 'Completed'),  -- order 5
    (6, 9,  6, '2025-04-14', '21:00:00', 'Dine-In',  'Completed'),  -- order 6
    (7, 2,  4, '2025-04-15', '14:00:00', 'Dine-In',  'Served'),     -- order 7
    (8, 6,  6, '2025-04-15', '14:30:00', 'Dine-In',  'Preparing'),  -- order 8
    (1, 4,  5, '2025-04-15', '15:00:00', 'Dine-In',  'Pending'),    -- order 9
    (2, 8,  4, '2025-04-15', '15:20:00', 'Takeaway', 'Pending');    -- order 10

-- Order items (subtotal 0 is a placeholder; the BEFORE trigger overwrites it)
insert into order_item (order_id, item_id, quantity, unit_price, subtotal, special_notes) values
    (1, 1, 1, 380.00, 0, null),
    (1, 7, 2,  50.00, 0, 'Extra crispy'),
    (1, 9, 1, 216.00, 0, null),

    (2, 5, 1, 620.00, 0, 'Less oil'),
    (2, 7, 3,  50.00, 0, null),
    (2, 11,2,  90.00, 0, null),

    (3, 3, 2, 180.00, 0, null),
    (3, 8, 1,  50.00, 0, null),
    (3, 6, 1,  90.00, 0, null),

    (4, 4, 2, 950.00, 0, 'Well done'),
    (4, 7, 6,  30.00, 0, null),
    (4, 12,4, 120.00, 0, 'Extra pistachios'),
    (4, 11,4,  60.00, 0, null),

    (5, 1, 1, 380.00, 0, null),
    (5, 7, 2,  50.00, 0, 'Pack separately'),

    (6, 12,1, 100.00, 0, null),

    (7, 3, 1, 180.00, 0, null),
    (7, 5, 1, 520.00, 0, 'Extra tomatoes'),
    (7, 7, 2,  30.00, 0, null),

    (8, 14,1, 320.00, 0, null),
    (8, 7, 2,  30.00, 0, null),
    (8, 9, 1,  80.00, 0, null),

    (9, 1, 2, 380.00, 0, null),
    (9, 7, 2,  30.00, 0, null),
    (9, 12,2, 120.00, 0, null),

    (10, 3, 4, 180.00, 0, null),
    (10, 7, 4,  30.00, 0, 'Pack separately');

-- The release trigger only fires on UPDATE, so tables of orders inserted as
-- Completed would stay "occupied". Free every table with no active order.
update restaurant_table rt
   set is_occupied = false
 where not exists (
         select 1 from orders o
          where o.table_id = rt.table_id
            and o.status not in ('Completed','Cancelled'));

-- ===== Demo accounts, payments and reports (dummy, deliberately weak) =====
-- Dummy accounts and deliberately weak dummy passwords. Not real credentials.

insert into app_user (username, role, password_md5, employee_id) values
    ('manager1', 'manager', md5('manager123'),  1),
    ('cashier1', 'cashier', md5('welcome1'),    7),
    ('waiter1',  'waiter',  md5('password123'), 4),
    ('waiter2',  'waiter',  md5('qwerty'),      5),
    ('kitchen1', 'kitchen', md5('chef2020'),    2);

insert into payment (order_id, amount, method, status, received_by, reference)
select o.order_id, o.total_amount, 'cash', 'Paid', 7, null
  from orders o
 where o.status = 'Completed';

insert into daily_report (report_date, revenue, order_count)
select order_date, sum(total_amount), count(*)
  from orders
 where status in ('Completed', 'Served')
 group by order_date;
