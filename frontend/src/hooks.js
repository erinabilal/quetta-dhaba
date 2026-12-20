import { useCallback, useEffect, useState } from 'react';

export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fn();
      setState({ data, error: null, loading: false });
    } catch (e) {
      setState({ data: null, error: e?.message || String(e), loading: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    load();
  }, [load]);
  return { ...state, reload: load };
}

export const labelOf = (row, fallbackKey) =>
  row?.name || row?.item_name || row?.full_name || row?.customer_name || row?.table_name ||
  (row?.table_number != null ? `Table ${row.table_number}` : null) ||
  (fallbackKey ? String(row?.[fallbackKey]) : '');

export const money = (v) => (v == null || v === '' ? '' : `Rs ${Number(v).toLocaleString()}`);
