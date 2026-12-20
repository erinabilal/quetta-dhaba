import { useMemo, useState } from 'react';
import api from '../backends';
import { useAsync, money } from '../hooks';
import { Loading, ErrorBox, PageHead } from '../components/Status';
import { C } from '../schema';

export default function Menu() {
  const { data, error, loading, reload } = useAsync(() => api.getMenu(), []);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');

  const categories = useMemo(
    () => [...new Set((data || []).map((m) => m.category).filter(Boolean))],
    [data],
  );
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data || []).filter(
      (m) =>
        (cat === 'all' || m.category === cat) &&
        (!needle || JSON.stringify(m).toLowerCase().includes(needle)),
    );
  }, [data, q, cat]);

  return (
    <>
      <PageHead title="Menu">
        <input type="search" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} />
        {categories.length > 0 && (
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
            <option value="all">All categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        )}
      </PageHead>
      <ErrorBox error={error} onRetry={reload} />
      {loading && <Loading />}
      {data && (
        <ul className="menu-list">
          {rows.map((m, i) => (
            <li key={m[C.itemId] ?? i}>
              <div>
                <span className="item-name">{m.name || m.item_name || `Item ${m[C.itemId]}`}</span>
                {m.category && <span className="item-cat">{m.category}</span>}
                {m.description && <p className="muted small">{m.description}</p>}
              </div>
              <span className="item-price">{money(m[C.price])}</span>
            </li>
          ))}
          {!rows.length && <p className="empty">No menu items match.</p>}
        </ul>
      )}
    </>
  );
}
