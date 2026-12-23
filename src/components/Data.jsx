import { useCallback, useEffect, useState } from 'react';

export function useLoad(fn) {
  const [state, set] = useState({ data: null, err: null, loading: true });
  const load = useCallback(() => {
    set((s) => ({ ...s, loading: true }));
    fn().then((data) => set({ data, err: null, loading: false }))
        .catch((e) => set({ data: null, err: e.message, loading: false }));
  }, [fn]);
  useEffect(load, [load]);
  return { ...state, reload: load };
}

const cell = (v) => (v && typeof v === 'object' ? Object.values(v).join(' ') : v === null || v === undefined ? '' : String(v));

export function Table({ rows }) {
  if (!rows?.length) return <p className="muted">Nothing to show. Either there is no data, or your role is not allowed to see it.</p>;
  const cols = Object.keys(rows[0]);
  return (
    <div className="scroll"><table>
      <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{cell(r[c])}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

export function Load({ res, children }) {
  if (res.loading) return <p className="muted">Loading…</p>;
  if (res.err) return <p className="err">Request failed: {res.err}</p>;
  return children(res.data);
}
