import { T, C } from '../schema';
import { md5 } from '../md5';
import {
  db,
  selectAll,
  createOrderCommon,
  createPaymentCommon,
  updateOrderStatusCommon,
  getReportsCommon,
} from './common';
import { runAttack as run } from './attacks';

const SESSION_KEY = 'quetta-insecure-session';

export const getMenu = () => selectAll(T.menu);
export const getTables = () => selectAll(T.tables);
export const getOrders = () => selectAll(T.orders);
export const getCustomers = () => selectAll(T.customers);
// staff_directory exposes salary on the insecure project (the bug being demonstrated)
export const getStaff = () => selectAll(T.staffDir);
export const getCompensation = async () => [];
export const getPayments = () => selectAll(T.payments);
export const createOrder = createOrderCommon;
export const createPayment = createPaymentCommon;
export const updateOrderStatus = updateOrderStatusCommon;
export const getReports = getReportsCommon;
export const getRole = () => null;

// Optional fake login: compare an MD5 hash fetched straight from app_user.
export async function login(username, password) {
  const { data, error } = await db()
    .from(T.appUser)
    .select('*')
    .eq(C.username, username)
    .limit(1);
  if (error) throw error;
  const row = data?.[0];
  if (!row || row[C.passwordHash] !== md5(password)) throw new Error('Wrong username or password.');
  const session = { email: row[C.username], role: row[C.role] || 'unknown' };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export async function logout() {
  sessionStorage.removeItem(SESSION_KEY);
}

export async function getSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export const runAttack = (id) => run(id, 'insecure');
