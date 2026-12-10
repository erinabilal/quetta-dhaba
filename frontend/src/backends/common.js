import { supabase } from '../supabaseClient';

const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const q = (t, s = '*') => supabase.from(t).select(s);
const sum = (rows, key, val) => {
  const m = {};
  rows.forEach((r) => { const k = key(r); m[k] = (m[k] || 0) + val(r); });
  return Object.entries(m);
};

export function makeBackend(secure) {
  const getProfile = async () => {
    if (!secure) return null;
    const { data } = await supabase.from('user_profile').select('role, employee_id').maybeSingle();
    return data;
  };

  return {
    getProfile,
    getMenu: async () => ok(await q('menu_item').order('category').order('item_name')),
    getTables: async () => ok(await q('restaurant_table').order('table_number')),
    getOrders: async () => ok(await q('orders', '*, customer(name), restaurant_table(table_number), employee(name)').order('order_id', { ascending: false })),

    async createOrder({ customer_id, table_id, order_type, items }) {
      const menu = ok(await q('menu_item', 'item_id, price'));
      const price = Object.fromEntries(menu.map((m) => [m.item_id, Number(m.price)]));
      // secure: employee_id is set by trigger from the login; insecure: client supplies it
      const [order] = ok(await supabase.from('orders')
        .insert({ customer_id, table_id, order_type, employee_id: secure ? undefined : 1 }).select());
      try {
        // unit_price is sent only because the column is NOT NULL; the secure trigger overwrites it
        ok(await supabase.from('order_item').insert(items.map((i) => ({
          order_id: order.order_id, item_id: i.item_id, quantity: i.quantity,
          special_notes: i.special_notes || null,
          unit_price: price[i.item_id], subtotal: price[i.item_id] * i.quantity,
        }))));
      } catch (e) {
        await supabase.from('orders').update({ status: 'Cancelled' }).eq('order_id', order.order_id);
        throw e;
      }
      return order;
    },

    updateOrderStatus: async (id, status) =>
      ok(await supabase.from('orders').update({ status }).eq('order_id', id).select()),

    async getCustomers() {
      if (!secure) return ok(await q('customer').order('name'));
      const p = await getProfile();
      const full = p && ['cashier', 'manager'].includes(p.role);
      return ok(await q(full ? 'customer' : 'customer_directory').order('name'));
    },

    async getStaff() {
      if (!secure) return ok(await q('employee').order('employee_id'));
      const staff = ok(await q('staff_directory').order('employee_id'));
      const p = await getProfile();
      if (p?.role !== 'manager') return staff;
      const comp = ok(await q('employee_compensation', 'employee_id, salary'));
      const priv = ok(await q('employee_private', 'employee_id, phone_number, address'));
      return staff.map((s) => ({
        ...s,
        ...(comp.find((c) => c.employee_id === s.employee_id) || {}),
        ...(priv.find((c) => c.employee_id === s.employee_id) || {}),
      }));
    },

    getPayments: async () => ok(await q('payment').order('payment_id', { ascending: false })),
    async createPayment({ order_id, method, reference }) {
      const [o] = ok(await q('orders', 'total_amount').eq('order_id', order_id));
      // secure trigger forces amount = order total; insecure accepts whatever is sent
      return ok(await supabase.from('payment')
        .insert({ order_id, method, reference: reference || null, amount: Number(o?.total_amount) || 1 }).select());
    },

    async getReports() {
      const orders = ok(await q('orders', 'order_date, total_amount, status'));
      const items = ok(await q('order_item', 'quantity, subtotal, menu_item(item_name, category), orders(status)'));
      const done = (s) => ['Completed', 'Served'].includes(s);
      const paid = items.filter((i) => done(i.orders?.status));
      const rows = (pairs, a, b) => pairs.map(([k, v]) => ({ [a]: k, [b]: Math.round(v * 100) / 100 }));
      return {
        daily_revenue: rows(sum(orders.filter((o) => done(o.status)), (o) => o.order_date, (o) => Number(o.total_amount)), 'date', 'revenue')
          .sort((x, y) => y.date.localeCompare(x.date)),
        popular_items: rows(sum(items, (i) => i.menu_item?.item_name, (i) => i.quantity), 'item', 'qty_ordered')
          .sort((x, y) => y.qty_ordered - x.qty_ordered),
        revenue_by_category: rows(sum(paid, (i) => i.menu_item?.category, (i) => Number(i.subtotal)), 'category', 'revenue')
          .sort((x, y) => y.revenue - x.revenue),
      };
    },

    async login(email, password) {
      if (!secure) throw new Error('The insecure project has no login: anyone with the anon key has full access.');
      return ok(await supabase.auth.signInWithPassword({ email, password }));
    },
    logout: async () => { await supabase.auth.signOut(); },
    getSession: async () => (await supabase.auth.getSession()).data.session,
  };
}
