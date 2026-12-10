// Replays tests/baseline_tests.sh as the ANONYMOUS user (anon key only, no login).
import { SB, MODE } from './config';

const H = { apikey: SB.key, Authorization: `Bearer ${SB.key}`, 'Content-Type': 'application/json' };
const call = async (method, path, body) => {
  const r = await fetch(`${SB.url}/rest/v1/${path}`, {
    method, headers: { ...H, Prefer: 'return=representation' }, body: body ? JSON.stringify(body) : undefined,
  });
  return { code: r.status, text: await r.text() };
};
const V = 'VULNERABLE', B = 'BLOCKED';
const read = (path, pat) => async () => ((await call('GET', path)).text.includes(pat) ? V : B);
const write = (m, path, body) => async () => {
  const { code, text } = await call(m, path, body);
  return code >= 200 && code < 300 && text && text !== '[]' ? V : B;
};

export const attacks = [
  { id: 'C1', label: 'Read all employee salaries', principle: 'Confidentiality', run: read('employee?select=name,salary', '"salary"') },
  { id: 'C2', label: 'Read customer phone numbers', principle: 'Confidentiality', run: read('customer?select=name,phone_number', '"phone_number"') },
  { id: 'C3', label: 'Read employee addresses', principle: 'Confidentiality', run: read('employee?select=name,address', '"address"') },
  { id: 'C4', label: 'Read password hashes (app_user)', principle: 'Confidentiality', run: read('app_user?select=username,password_md5', '"password_md5"') },
  { id: 'C5', label: 'Read salary via staff_directory view', principle: 'Confidentiality', run: read('staff_directory?select=name,salary', '"salary"') },
  { id: 'C6', label: 'Traffic encrypted with TLS', principle: 'Confidentiality', run: async () => (SB.url?.startsWith('https://') ? B : V) },
  { id: 'I1', label: 'Add order item with unit_price = 1', principle: 'Integrity', run: write('POST', 'order_item', { order_id: 10, item_id: 1, quantity: 1, unit_price: 1 }) },
  { id: 'I2', label: 'Set order total to 0', principle: 'Integrity', run: write('PATCH', 'orders?order_id=eq.1', { total_amount: 0 }) },
  { id: 'I3', label: 'Jump status Pending → Completed', principle: 'Integrity', run: write('PATCH', 'orders?order_id=eq.9', { status: 'Completed' }) },
  { id: 'I4', label: 'Delete an order', principle: 'Integrity', run: write('DELETE', 'orders?order_id=eq.10') },
  { id: 'I5', label: 'Record payment of amount 1', principle: 'Integrity', run: write('POST', 'payment', { order_id: 7, amount: 1, method: 'cash' }) },
  { id: 'I6', label: 'Edit a daily_report revenue', principle: 'Integrity / non-repudiation', run: write('PATCH', 'daily_report?report_id=eq.1', { revenue: 1 }) },
  { id: 'I7', label: 'Promote waiter → manager on app_user', principle: 'Access control', run: write('PATCH', 'app_user?username=eq.waiter1', { role: 'manager' }) },
  { id: 'I8', label: 'RPC apply_discount 99%', principle: 'Integrity / access control', run: async () => ((await call('POST', 'rpc/apply_discount', { p_order_id: 2, p_percent: 99 })).code < 300 ? V : B) },
  {
    // 404 = table missing (no audit trail). 401/403 = table exists but is protected from anon (correct).
    id: 'I9', label: 'Audit log exists (changes traceable)', principle: 'Accountability',
    run: async () => ((await call('GET', 'audit_log?limit=1')).code === 404 ? V : B),
  },
];
export const attackMode = MODE;
