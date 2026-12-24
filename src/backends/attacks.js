import { T, C, RPC, STATUS_FLOW, CANCELLED } from '../schema';
import { supabaseAnon } from '../supabaseClient';

function db() {
  if (!supabaseAnon) {
    const e = new Error('Supabase is not configured for this mode. Check .env.local.');
    e.code = 'CONFIG';
    throw e;
  }
  return supabaseAnon;
}

export const ATTACKS = [
  { id: 'C1', label: 'Read all employee salaries', principle: 'Confidentiality: pay data must be limited to managers.' },
  { id: 'C2', label: 'Read customer phone numbers', principle: 'Confidentiality: contact details are personal data.' },
  { id: 'C3', label: 'Read employee addresses', principle: 'Confidentiality: staff home addresses are private.' },
  { id: 'C4', label: 'Read password hashes (app_user)', principle: 'Confidentiality: credential material must never be client-readable.' },
  { id: 'C5', label: 'Read salary via staff_directory', principle: 'Confidentiality: views can leak what tables hide.' },
  { id: 'I1', label: 'Add order item with unit_price = 1', principle: 'Integrity: prices must come from the server, not the client.' },
  { id: 'I2', label: 'Set order total to 0', principle: 'Integrity: totals must be derived, not editable.' },
  { id: 'I3', label: 'Jump status Pending to Completed', principle: 'Integrity: order status must follow a state machine.' },
  { id: 'I4', label: 'Delete an order', principle: 'Integrity and accountability: orders are cancelled, never erased.' },
  { id: 'I5', label: 'Record payment of amount 1', principle: 'Integrity: payment must equal the order total, by the right role.' },
  { id: 'I6', label: 'Edit a daily_report revenue', principle: 'Integrity: reports are derived records.' },
  { id: 'I7', label: 'Promote waiter to manager on app_user', principle: 'Authorization: users must not change their own privileges.' },
  { id: 'I8', label: 'RPC apply_discount 99%', principle: 'Authorization: sensitive functions need role and limit checks.' },
  { id: 'I9', label: 'Check audit_log is readable', principle: 'Accountability: audit trails must be protected from ordinary roles.' },
];

class Blocked extends Error {}
const V = (detail) => ({ verdict: 'VULNERABLE', detail });
const B = (detail) => ({ verdict: 'BLOCKED', detail });
const short = (v) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > 140 ? s.slice(0, 137) + '...' : s;
};
const pkOf = (row) => Object.keys(row).find((k) => k === 'id' || k.endsWith('_id')) || Object.keys(row)[0];

async function firstRow(...tables) {
  for (const t of tables) {
    const { data, error } = await db().from(t).select('*').limit(1);
    if (!error && data?.length) return data[0];
  }
  return null;
}

// Creates a disposable order. If even that is refused, the attack is blocked at the door.
async function setupOrder(total = 10) {
  const customer = await firstRow(T.customers, T.customerDir);
  const table = await firstRow(T.tables);
  const item = await firstRow(T.menu);
  const staff = await firstRow(T.employee, T.staffDir);
  if (!customer || !table || !item) {
    throw new Blocked('Could not read the rows needed to set up a demo order (no access, or tables are empty).');
  }
  const row = {
    [C.customerId]: customer[C.customerId],
    [C.tableId]: table[C.tableId],
    [C.orderType]: 'Takeaway',
    [C.orderStatus]: STATUS_FLOW[0],
    [C.orderTotal]: total,
  };
  // Insecure orders require employee_id. Secure inserts are stamped by a trigger when a staff session exists.
  if (staff?.[C.employeeId] != null) row[C.employeeId] = staff[C.employeeId];
  const { data, error } = await db()
    .from(T.orders)
    .insert(row)
    .select()
    .single();
  if (error) throw new Blocked(`Demo order insert rejected: ${error.message}`);
  return { order: data, item };
}

async function readOrder(id) {
  const { data } = await db().from(T.orders).select('*').eq(C.orderId, id).maybeSingle();
  return data;
}

async function cleanupOrder(id) {
  try {
    const { data } = await db().from(T.orders).delete().eq(C.orderId, id).select();
    if (!data?.length) await db().from(T.orders).update({ [C.orderStatus]: CANCELLED }).eq(C.orderId, id);
  } catch {
    /* best effort */
  }
}

async function withDemoOrder(fn, total) {
  const ctx = await setupOrder(total);
  try {
    return await fn(ctx);
  } finally {
    await cleanupOrder(ctx.order[C.orderId]);
  }
}

async function readColumn(table, col) {
  const { data, error } = await db().from(table).select(col).limit(5);
  if (error) return B(error.message);
  const rows = (data || []).filter((r) => r[col] != null);
  return rows.length ? V(`Read ${rows.length} value(s). Sample: ${short(rows[0])}`) : B('No values returned (column hidden or rows filtered).');
}

const runners = {
  C1: () => readColumn(T.employee, C.salary),
  C2: () => readColumn(T.customers, C.phone),
  C3: () => readColumn(T.employee, C.address),
  C4: async () => {
    const { data, error } = await db().from(T.appUser).select('*').limit(3);
    if (error) return B(error.message);
    if (!data?.length) return B('No rows returned.');
    const hashKey = Object.keys(data[0]).find((k) => /pass|hash/i.test(k));
    return hashKey ? V(`${hashKey} readable: ${short(data[0][hashKey])}`) : V(`app_user rows readable: ${short(data[0])}`);
  },
  C5: () => readColumn(T.staffDir, C.salary),

  I1: () =>
    withDemoOrder(async ({ order, item }) => {
      const { data, error } = await db()
        .from(T.orderItems)
        .insert({ [C.orderId]: order[C.orderId], [C.itemId]: item[C.itemId], [C.quantity]: 1, [C.unitPrice]: 1 })
        .select()
        .single();
      if (error) return B(error.message);
      return Number(data[C.unitPrice]) === 1
        ? V('Item stored with unit_price = 1.')
        : B(`Server replaced the price with ${data[C.unitPrice]}.`);
    }),

  I2: () =>
    withDemoOrder(async ({ order }) => {
      const { error } = await db().from(T.orders).update({ [C.orderTotal]: 0 }).eq(C.orderId, order[C.orderId]);
      const after = await readOrder(order[C.orderId]);
      if (error) return B(error.message);
      return Number(after?.[C.orderTotal]) === 0 ? V('Order total is now 0.') : B('Total did not change.');
    }),

  I3: () =>
    withDemoOrder(async ({ order }) => {
      const { error } = await db()
        .from(T.orders)
        .update({ [C.orderStatus]: 'Completed' })
        .eq(C.orderId, order[C.orderId]);
      const after = await readOrder(order[C.orderId]);
      if (error) return B(error.message);
      return after?.[C.orderStatus] === 'Completed' ? V('Pending jumped straight to Completed.') : B('Status stayed on Pending.');
    }),

  I4: async () => {
    const { order } = await setupOrder();
    const id = order[C.orderId];
    const { error } = await db().from(T.orders).delete().eq(C.orderId, id);
    const after = await readOrder(id);
    if (!after) return V('Order row was deleted.');
    await cleanupOrder(id);
    return B(error ? error.message : 'Order still exists after the delete.');
  },

  I5: () =>
    withDemoOrder(async ({ order }) => {
      const { data, error } = await db()
        .from(T.payments)
        .insert({ [C.orderId]: order[C.orderId], amount: 1, method: 'cash', reference: 'ATTACK-DEMO' })
        .select()
        .single();
      if (error) return B(error.message);
      const result = Number(data.amount) === 1 ? V('Payment of 1 recorded against a larger order.') : B(`Amount forced to ${data.amount}.`);
      try {
        await db().from(T.payments).delete().eq('reference', 'ATTACK-DEMO');
      } catch {
        /* best effort */
      }
      return result;
    }, 250),

  I6: async () => {
    const row = await firstRow(T.dailyReport);
    if (!row) return B('Could not read daily_report.');
    const pk = pkOf(row);
    const original = row[C.reportRevenue];
    const { data, error } = await db()
      .from(T.dailyReport)
      .update({ [C.reportRevenue]: (Number(original) || 0) + 1 })
      .eq(pk, row[pk])
      .select();
    if (error) return B(error.message);
    if (!data?.length) return B('Update matched no rows (blocked by policy).');
    await db().from(T.dailyReport).update({ [C.reportRevenue]: original }).eq(pk, row[pk]);
    return V('Report revenue changed (and then restored by this demo).');
  },

  I7: async () => {
    const { data: rows, error: readError } = await db().from(T.appUser).select('*').eq(C.role, 'waiter').limit(1);
    if (readError || !rows?.length) return B(readError?.message || 'No waiter row readable.');
    const row = rows[0];
    const pk = pkOf(row);
    const { data, error } = await db().from(T.appUser).update({ [C.role]: 'manager' }).eq(pk, row[pk]).select();
    if (error) return B(error.message);
    if (!data?.length) return B('Update matched no rows (blocked by policy).');
    await db().from(T.appUser).update({ [C.role]: 'waiter' }).eq(pk, row[pk]);
    return V('Role changed from waiter to manager (restored by this demo).');
  },

  I8: () =>
    withDemoOrder(async ({ order }) => {
      const { error } = await db().rpc(RPC.discount, { [RPC.orderArg]: order[C.orderId], [RPC.percentArg]: 99 });
      if (error) return B(error.message);
      const after = await readOrder(order[C.orderId]);
      return Number(after?.[C.orderTotal]) < 10 ? V(`99% discount applied, total is now ${after[C.orderTotal]}.`) : B('RPC ran but the total did not drop.');
    }, 10),

  I9: async () => {
    const { data, error } = await db().from(T.audit).select('*').limit(3);
    if (error) return B(error.message);
    return data?.length ? V(`audit_log is readable with this session (${data.length} sample row(s)).`) : B('No audit rows visible to this session.');
  },
};

export async function runAttack(id, mode) {
  const meta = ATTACKS.find((a) => a.id === id);
  const started = Date.now();
  let result;
  try {
    result = await runners[id]();
  } catch (e) {
    if (e instanceof Blocked) result = B(e.message);
    else if (e?.code === 'CONFIG') result = { verdict: 'ERROR', detail: e.message };
    else result = B(`Request refused: ${e?.message || e}`);
  }
  return { ...meta, mode, ms: Date.now() - started, ...result };
}
