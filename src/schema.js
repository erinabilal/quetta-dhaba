// Single place to adjust names if the Postgres schema differs from these guesses.
// Check them against the SQL files in the repo (Postgres names are lowercase).

export const T = {
  menu: 'menu_item',
  tables: 'restaurant_table',
  orders: 'orders',
  orderItems: 'order_item',
  customers: 'customer',
  customerDir: 'customer_directory',
  staffDir: 'staff_directory', // insecure only
  employee: 'employee',
  compensation: 'employee_compensation', // secure, manager
  employeePrivate: 'employee_private', // secure, manager
  payments: 'payment',
  dailyReport: 'daily_report',
  appUser: 'app_user',
  audit: 'audit_log',
  profile: 'user_profile',
};

export const C = {
  orderId: 'order_id',
  orderTotal: 'total_amount',
  orderStatus: 'status',
  orderType: 'order_type',
  customerId: 'customer_id',
  tableId: 'table_id',
  itemId: 'item_id',
  price: 'price',
  unitPrice: 'unit_price',
  quantity: 'quantity',
  notes: 'special_notes',
  salary: 'salary',
  phone: 'phone_number',
  address: 'address',
  passwordHash: 'password_hash',
  role: 'role',
  username: 'username',
  reportRevenue: 'total_revenue',
};

export const RPC = {
  discount: 'apply_discount',
  orderArg: 'p_order_id',
  percentArg: 'p_percent',
};

export const ORDER_TYPES = ['Dine-in', 'Takeaway', 'Delivery'];
export const STATUS_FLOW = ['Pending', 'Preparing', 'Served', 'Completed'];
export const CANCELLED = 'Cancelled';
export const PAY_METHODS = ['Cash', 'Card', 'Online'];
