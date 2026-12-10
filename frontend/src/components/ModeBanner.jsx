import { MODE, SWITCH, setMode } from '../config';
export default function ModeBanner({ role, email, onLogout }) {
  const secure = MODE === 'secure';
  return (
    <div className={`banner ${secure ? 'ok' : 'bad'}`}>
      <strong>{secure ? 'SECURE' : 'INSECURE'}</strong>
      <span>{secure ? 'Auth + RLS + integrity triggers' : 'Open access: demo and “before” evidence only'}</span>
      <span className="grow" />
      {email && <span>{email}{role ? ` (${role})` : ''}</span>}
      {email && <button onClick={onLogout}>Log out</button>}
      {SWITCH && <button onClick={() => setMode(secure ? 'insecure' : 'secure')}>Switch to {secure ? 'insecure' : 'secure'}</button>}
    </div>
  );
}
