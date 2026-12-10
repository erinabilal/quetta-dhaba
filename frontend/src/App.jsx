import { useEffect, useState } from 'react';
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import api from './backends';
import { MODE } from './config';
import { configured } from './supabaseClient';
import ModeBanner from './components/ModeBanner';
import Login from './pages/Login';
import AttackDemo from './pages/AttackDemo';
import Orders from './pages/Orders';
import Payments from './pages/Payments';
import { Menu, Tables, Customers, Staff, Reports } from './pages/Simple';

export default function App() {
  const [session, setSession] = useState(undefined), [role, setRole] = useState(null);
  const refresh = async () => {
    const s = await api.getSession().catch(() => null);
    setSession(s); setRole(s ? (await api.getProfile().catch(() => null))?.role : null);
  };
  useEffect(() => { refresh(); }, []);
  if (!configured) return <p className="err pad">Missing Supabase URL or anon key for “{MODE}” mode. Copy .env.example to .env.local and fill it in.</p>;
  if (session === undefined) return <p className="pad">Loading…</p>;

  const locked = MODE === 'secure' && !session;
  const guard = (el) => (locked ? <Login onDone={refresh} /> : el);
  const links = [['/', 'Menu'], ['/tables', 'Tables'], ['/orders', 'Orders'], ['/customers', 'Customers'], ['/staff', 'Staff'], ['/payments', 'Payments'], ['/reports', 'Reports'], ['/attack', 'Attack demo']];
  return (
    <HashRouter>
      <ModeBanner role={role} email={session?.user?.email} onLogout={async () => { await api.logout(); refresh(); }} />
      <nav>{links.map(([to, t]) => <NavLink key={to} to={to} end>{t}</NavLink>)}</nav>
      <main><Routes>
        <Route path="/" element={guard(<Menu />)} />
        <Route path="/tables" element={guard(<Tables />)} />
        <Route path="/orders" element={guard(<Orders />)} />
        <Route path="/customers" element={guard(<Customers />)} />
        <Route path="/staff" element={guard(<Staff />)} />
        <Route path="/payments" element={guard(<Payments />)} />
        <Route path="/reports" element={guard(<Reports />)} />
        <Route path="/attack" element={<AttackDemo />} />
      </Routes></main>
    </HashRouter>
  );
}
