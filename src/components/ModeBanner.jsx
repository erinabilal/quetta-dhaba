import { ENABLE_SWITCH, MODE, switchMode } from '../config';
import { useAuth } from '../auth.jsx';

export default function ModeBanner() {
  const { session, logout } = useAuth();
  const secure = MODE === 'secure';
  return (
    <div className={`banner ${secure ? 'banner-secure' : 'banner-insecure'}`} role="status">
      <strong>{secure ? 'SECURE' : 'INSECURE'}</strong>
      <span className="banner-text">
        {secure
          ? 'Auth, row level security and integrity triggers are on.'
          : 'Open access demo backend. Anyone with the key can read and change data.'}
      </span>
      <span className="banner-spacer" />
      {session && (
        <span className="banner-user">
          {session.email} ({session.role})
          <button className="link-btn" onClick={logout}>Log out</button>
        </span>
      )}
      {ENABLE_SWITCH && (
        <button className="banner-switch" onClick={() => switchMode(secure ? 'insecure' : 'secure')}>
          Switch to {secure ? 'insecure' : 'secure'}
        </button>
      )}
    </div>
  );
}
