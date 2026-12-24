import { supabase } from '../supabaseClient';
import { T, C, STATUS_FLOW } from '../schema';

export function db() {
  if (!supabase) {
    const e = new Error('Supabase is not configured for this mode. Check .env.local.');
    e.code = 'CONFIG';
    throw e;
  }
  return supabase;
}

export async function selectAll(table, build) {
  let q = db().from(table).select('*');
  if (build) q = build(q);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function createOrderCommon({ customer_id, table_id, employee_id, order_type, items }) {
  if (!items?.length) throw new Error('Add at least one item.');
  if (!customer_id) throw new Error('Choose a customer.');
  if (!table_id) throw new Error('Choose a table.');
  const menu = await selectAll(T.menu);
  const priceById = new Map(menu.map((m) => [m[C.itemId], Number(m[C.price])]));
  const lines = items.map((i) => ({
    [C.itemId]: i.item_id,
    [C.quantity]: Number(i.quantity) || 1,
    [C.unitPrice]: priceById.get(i.item_id) ?? 0,
    [C.notes]: i.special_notes || null,
  }));
  const total = lines.reduce((s, l) => s + l[C.unitPrice] * l[C.quantity], 0);
  const row = {
    [C.customerId]: Number(customer_id),
    [C.tableId]: Number(table_id),
    [C.orderType]: order_type === 'Dine-in' ? 'Dine-In' : order_type,
    [C.orderStatus]: STATUS_FLOW[0],
    [C.orderTotal]: total,
  };
  // Secure inserts leave employee_id empty so the database trigger can stamp the signed-in staff member.
  if (employee_id) row[C.employeeId] = Number(employee_id);

  const { data: order, error } = await db()
    .from(T.orders)
    .insert(row)
    .select()
    .single();
  if (error) throw error;

  const { error: lineError } = await db()
    .from(T.orderItems)
    .insert(lines.map((l) => ({ ...l, [C.orderId]: order[C.orderId] })));
  if (lineError) {
    throw new Error(`Order created but items failed: ${lineError.message}`);
  }
  return order;
}

export async function createPaymentCommon({ order_id, method, reference }) {
  const { data: order, error } = await db()
    .from(T.orders)
    .select('*')
    .eq(C.orderId, order_id)
    .single();
  if (error) throw error;
  const { data, error: payError } = await db()
    .from(T.payments)
    .insert({
      [C.orderId]: order_id,
      amount: order[C.orderTotal],
      method: String(method || '').toLowerCase(),
      reference: reference || null,
    })
    .select()
    .single();
  if (payError) throw payError;
  return data;
}

export async function updateOrderStatusCommon(orderId, status) {
  const { data, error } = await db()
    .from(T.orders)
    .update({ [C.orderStatus]: status })
    .eq(C.orderId, orderId)
    .select();
  if (error) throw error;
  if (!data?.length) throw new Error('Nothing was updated. The change was rejected or the order was not found.');
  return data[0];
}

export async function getReportsCommon() {
  const daily = await selectAll(T.dailyReport);
  const orders = await selectAll(T.orders);
  const byDay = new Map();
  for (const o of orders) {
    const stamp = o.created_at || o.order_date || o.order_time;
    if (!stamp) continue;
    const day = String(stamp).slice(0, 10);
    const entry = byDay.get(day) || { day, orders: 0, revenue: 0 };
    entry.orders += 1;
    if (o[C.orderStatus] !== 'Cancelled') entry.revenue += Number(o[C.orderTotal]) || 0;
    byDay.set(day, entry);
  }
  const live = [...byDay.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
  return { daily, live };
}
