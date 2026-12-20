import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth.jsx';
import ModeBanner from './components/ModeBanner.jsx';
import { Loading } from './components/Status.jsx';
import { MODE } from './config';
import Menu from './pages/Menu.jsx';
import Tables from './pages/Tables.jsx';
import Orders from './pages/Orders.jsx';
import Customers from './pages/Customers.jsx';
import Staff from './pages/Staff.jsx';
import Payments from './pages/Payments.jsx';
import Reports from './pages/Reports.jsx';
import Login from './pages/Login.jsx';
import AttackDemo from './pages/AttackDemo.jsx';

const ALL = ['manager', 'cashier', 'waiter', 'kitchen'];
const PAGES = [
  { path: 'menu', label: 'Menu', el: <Menu />, roles: ALL },
  { path: 'tables', label: 'Tables', el: <Tables />, roles: ALL },
  { path: 'orders', label: 'Orders', el: <Orders />, roles: ALL },
  { path: 'customers', label: 'Customers', el: <Customers />, roles: ['manager', 'cashier', 'waiter'] },
  { path: 'staff', label: 'Staff', el: <Staff />, roles: ALL },
  { path: 'payments', label: 'Payments', el: <Payments />, roles: ['manager', 'cashier'] },
  { path: 'reports', label: 'Reports', el: <Reports />, roles: ['manager'] },
  { path: 'attack-demo', label: 'Attack demo', el: <AttackDemo />, roles: ALL },
];

function Shell() {
  const { session, ready, role } = useAuth();
  const secure = MODE === 'secure';
  if (!ready) return <main className="content"><Loading /></main>;

  const allowed = (p) => !secure || p.roles.includes(role);
  const visible = PAGES.filter(allowed);

  return (
    <div className="app">
      <ModeBanner />
      <div className="layout">
        <nav className="sidebar" aria-label="Main">
          <div className="brand">
            <span className="brand-name">Quetta Darbar</span>
            <span className="brand-sub">Staff console</span>
          </div>
          {visible.map((p) => (
            <NavLink key={p.path} to={`/${p.path}`} className={({ isActive }) => (isActive ? 'active' : '')}>
              {p.label}
            </NavLink>
          ))}
          {!session && <NavLink to="/login" className={({ isActive }) => (isActive ? 'active' : '')}>Login</NavLink>}
        </nav>
        <main className="content">
          <Routes>
            <Route path="/login" element={<Login />} />
            {PAGES.map((p) => (
              <Route
                key={p.path}
                path={`/${p.path}`}
                element={
                  secure && !session ? <Navigate to="/login" replace /> : allowed(p) ? p.el : <Forbidden />
                }
              />
            ))}
            <Route path="*" element={<Navigate to={secure && !session ? '/login' : '/menu'} replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function Forbidden() {
  return (
    <div className="login">
      <h1>Not available for your role</h1>
      <p className="muted">Ask a manager if you need this page. The database enforces this too, not just the menu.</p>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </AuthProvider>
  );
}
