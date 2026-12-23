import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const ROLES = ['manager', 'cashier', 'waiter', 'kitchen'];

export default function Login() {
  const { login, session, mode } = useAuth();
  const nav = useNavigate();
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const secure = mode === 'secure';

  if (session) return <Navigate to="/menu" replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await login(user.trim(), pass);
      nav('/menu');
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="welcome">
      <div className="welcome-form">
      <h1>Welcome back</h1>
      <p className="muted">
        {secure
          ? 'Sign in with your staff account. Your role decides which pages and rows you can see.'
          : 'This backend does not require a login. The form checks an MD5 hash that anyone can read from app_user.'}
      </p>
      <form onSubmit={submit} className="stack">
        <label>{secure ? 'Email or role name' : 'Username'}
          <input value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" required />
        </label>
        <label>Password
          <input type={show ? 'text' : 'password'} value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" required />
        </label>
        <button type="button" className="peek" onClick={() => setShow(!show)}>{show ? 'Hide password' : 'Show password'}</button>
        {secure && (
          <div className="quick">
            <span className="muted small">Quick fill:</span>
            {ROLES.map((r) => (
              <button type="button" key={r} className="ghost" onClick={() => setUser(`${r}@quetta.app`)}>{r}</button>
            ))}
          </div>
        )}
        {err && <p className="bad" role="alert">{err}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
      </form>
      </div>
      <div className="welcome-art">
        <img src="/food/karahi.jpg" alt="Karahi" />
        <img src="/food/aloo-paratha.jpg" alt="Aloo paratha" />
        <img src="/food/lassi.jpg" alt="Lassi" />
      </div>
    </div>
  );
}
