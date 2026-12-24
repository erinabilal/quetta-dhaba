import { useNavigate } from 'react-router-dom';
import api from '../backends';
import { useAsync, labelOf } from '../hooks';
import { Loading, ErrorBox, PageHead } from '../components/Status';
import { C } from '../schema';

const busy = (t) => {
  const s = String(t.status ?? t.is_occupied ?? t.occupied ?? '').toLowerCase();
  return ['occupied', 'true', 'busy', 'reserved'].includes(s);
};

export default function Tables() {
  const { data, error, loading, reload } = useAsync(() => api.getTables(), []);
  const go = useNavigate();
  const taken = (data || []).filter(busy).length;
  return (
    <>
      <PageHead title="Tables">
        {data && <span className="muted">{taken} of {data.length} occupied</span>}
        <button onClick={reload}>Refresh</button>
      </PageHead>
      <ErrorBox error={error} onRetry={reload} />
      {loading && <Loading />}
      <div className="tile-grid">
        {(data || []).map((t, i) => (
          <button disabled={busy(t)} onClick={() => { sessionStorage.setItem('table', t[C.tableId]); go('/orders'); }} key={t[C.tableId] ?? i} className={`tile ${busy(t) ? 'tile-busy' : 'tile-free'}`}>
            <span className="seats" aria-hidden="true">{Array.from({ length: Math.min(Number(t[C.seatingCapacity]) || 4, 8) }, (_, k) => <i key={k} />)}</span>
            <span className="tile-name">{labelOf(t, C.tableId) || `Table ${t[C.tableId]}`}</span>
            <span className="tile-state">{busy(t) ? 'Occupied' : 'Free, tap to order'}</span>
            {t[C.seatingCapacity] != null && <span className="muted small">Seats {t[C.seatingCapacity]}</span>}
          </button>
        ))}
      </div>
    </>
  );
}
