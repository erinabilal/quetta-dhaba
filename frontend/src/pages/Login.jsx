import { useState } from 'react';
import api from '../backends';
import { MODE } from '../config';

export default function Login({ onDone }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [err, setErr] = useState('');
  const go = async () => { try { await api.login(email, password); setErr(''); onDone(); } catch (e) { setErr(e.message); } };
  return (<div className="narrow"><h2>Staff login</h2>
    {MODE === 'insecure' && <p className="muted">Insecure mode needs no login.</p>}
    <div className="row">{['manager', 'cashier', 'waiter', 'kitchen'].map((r) => <button key={r} onClick={() => setEmail(`${r}@quetta.app`)}>{r}</button>)}</div>
    <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
    <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
    <button className="primary" onClick={go}>Log in</button>{err && <p className="err">{err}</p>}</div>);
}
