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
          <div key={t[C.tableId] ?? i} className={`tile ${busy(t) ? 'tile-busy' : 'tile-free'}`}>
            <span className="tile-name">{labelOf(t, C.tableId) || `Table ${t[C.tableId]}`}</span>
            <span className="tile-state">{busy(t) ? 'Occupied' : 'Free'}</span>
            {t.capacity != null && <span className="muted small">Seats {t.capacity}</span>}
          </div>
        ))}
      </div>
    </>
  );
}
