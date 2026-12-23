export function Loading() {
  return <p className="muted">Loading...</p>;
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="error-box" role="alert">
      <p><strong>Request failed.</strong> {error}</p>
      <p className="muted">
        On the secure backend a 401 or 403 is often correct row level security. Check that you are logged in as the right role before treating it as a bug.
      </p>
      {onRetry && <button onClick={onRetry}>Try again</button>}
    </div>
  );
}

const COVERS = { Orders: 'thali', Tables: 'karahi', Customers: 'chai', Staff: 'naan', Payments: 'gulab', Reports: 'paratha-spread' };

export function PageHead({ title, children }) {
  return (
    <header className="page-head cover" style={{ backgroundImage: `url(/food/${COVERS[title] || 'thali'}.jpg)` }}>
      <h1>{title}</h1>
      <div className="page-actions">{children}</div>
    </header>
  );
}
