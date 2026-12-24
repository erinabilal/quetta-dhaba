import { T } from '../schema';
import {
  db,
  selectAll,
  createOrderCommon,
  createPaymentCommon,
  updateOrderStatusCommon,
  getReportsCommon,
} from './common';
import { runAttack as run } from './attacks';

let role = null;

async function loadRole(user) {
  // RLS limits user_profile to the caller's own row, so no key name is needed.
  const { data } = await db().from(T.profile).select('*').limit(1).maybeSingle();
  // The four project accounts are named after their role (manager@quetta.app, ...).
  role = data?.role ?? user.email?.split('@')[0] ?? null;
  return role;
}

export const getRole = () => role;

export async function login(emailOrUsername, password) {
  const email = emailOrUsername.includes('@') ? emailOrUsername : `${emailOrUsername}@quetta.app`;
  const { data, error } = await db().auth.signInWithPassword({ email, password });
  if (error) throw error;
  await loadRole(data.user);
  return { email: data.user.email, role };
}

export async function logout() {
  await db().auth.signOut();
  role = null;
}

export async function getSession() {
  const { data } = await db().auth.getSession();
  const session = data?.session;
  if (!session) {
    role = null;
    return null;
  }
  if (!role) await loadRole(session.user);
  return { email: session.user.email, role };
}

export const getMenu = () => selectAll(T.menu);
export const getTables = () => selectAll(T.tables);
export const getOrders = () => selectAll(T.orders);
// Waiters get names only through the directory view, never raw phone numbers.
export const getCustomers = () => selectAll(role === 'waiter' ? T.customerDir : T.customers);
// Public roster only: name, role, shift. Salary and contact details stay in manager-only tables.
export const getStaff = () => selectAll(T.staffDir);
export const getCompensation = () => selectAll(T.compensation); // manager only
export const getPayments = () => selectAll(T.payments);
export const createOrder = createOrderCommon;
export const createPayment = createPaymentCommon; // server forces amount and checks cashier role
export const updateOrderStatus = updateOrderStatusCommon;
export const getReports = getReportsCommon;

export const runAttack = (id) => run(id, 'secure');
