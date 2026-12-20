import { useState } from 'react';
import api from '../backends';
import { useAsync, labelOf, money } from '../hooks';
import { Loading, ErrorBox, PageHead } from '../components/Status';
import { C, ORDER_TYPES, STATUS_FLOW, CANCELLED } from '../schema';

function NewOrder({ onCreated }) {
  const menu = useAsync(() => api.getMenu(), []);
  const customers = useAsync(() => api.getCustomers().catch(() => []), []);
  const tables = useAsync(() => api.getTables(), []);
  const [customerId, setCustomerId] = useState('');
  const [tableId, setTableId] = useState('');
  const [type, setType] = useState(ORDER_TYPES[0]);
  const [lines, setLines] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const addLine = () => menu.data?.length && setLines([...lines, { item_id: menu.data[0][C.itemId], quantity: 1, special_notes: '' }]);
  const setLine = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const price = (id) => Number((menu.data || []).find((m) => String(m[C.itemId]) === String(id))?.[C.price]) || 0;
  const total = lines.reduce((s, l) => s + price(l.item_id) * (Number(l.quantity) || 0), 0);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const order = await api.createOrder({
        customer_id: customerId || null,
        table_id: tableId || null,
        order_type: type,
        items: lines.map((l) => ({ ...l, item_id: isNaN(l.item_id) ? l.item_id : Number(l.item_id) })),
      });
      setMsg({ ok: true, text: `Order ${order[C.orderId]} created.` });
      setLines([]);
      onCreated();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="panel" open>
      <summary>New order</summary>
      <form onSubmit={submit} className="form-grid">
        <label>Customer
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Walk-in</option>
            {(customers.data || []).map((c, i) => (
              <option key={i} value={c[C.customerId]}>{labelOf(c, C.customerId)}</option>
            ))}
          </select>
        </label>
        <label>Table
          <select value={tableId} onChange={(e) => setTableId(e.target.value)}>
            <option value="">No table</option>
            {(tables.data || []).map((t, i) => (
              <option key={i} value={t[C.tableId]}>{labelOf(t, C.tableId) || `Table ${t[C.tableId]}`}</option>
            ))}
          </select>
        </label>
        <label>Order type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {ORDER_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>

        <div className="lines">
          {lines.map((l, i) => (
            <div className="line" key={i}>
              <select value={l.item_id} onChange={(e) => setLine(i, { item_id: e.target.value })} aria-label="Item">
                {(menu.data || []).map((m, k) => (
                  <option key={k} value={m[C.itemId]}>{labelOf(m, C.itemId)} ({money(m[C.price])})</option>
                ))}
              </select>
              <input type="number" min="1" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} aria-label="Quantity" />
              <input placeholder="Notes" value={l.special_notes} onChange={(e) => setLine(i, { special_notes: e.target.value })} aria-label="Special notes" />
              <button type="button" className="ghost" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <button type="button" className="ghost" onClick={addLine} disabled={!menu.data?.length}>Add item</button>
        </div>

        <div className="form-foot">
          <span className="total">Total {money(total)}</span>
          <button type="submit" className="primary" disabled={busy || !lines.length}>{busy ? 'Saving...' : 'Place order'}</button>
        </div>
        {msg && <p className={msg.ok ? 'ok' : 'bad'} role="status">{msg.text}</p>}
      </form>
    </details>
  );
}

export default function Orders() {
  const { data, error, loading, reload } = useAsync(() => api.getOrders(), []);
  const [msg, setMsg] = useState(null);

  async function move(order, status) {
    setMsg(null);
    try {
      await api.updateOrderStatus(order[C.orderId], status);
      reload();
    } catch (e) {
      setMsg(e.message);
    }
  }

  const nextOf = (s) => STATUS_FLOW[STATUS_FLOW.indexOf(s) + 1];

  return (
    <>
      <PageHead title="Orders"><button onClick={reload}>Refresh</button></PageHead>
      <NewOrder onCreated={reload} />
      <ErrorBox error={error} onRetry={reload} />
      {msg && <p className="bad" role="alert">{msg}</p>}
      {loading && <Loading />}
      {data && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Order</th><th>Type</th><th>Table</th><th>Total</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {data.map((o) => {
                const s = o[C.orderStatus];
                const next = nextOf(s);
                return (
                  <tr key={o[C.orderId]}>
                    <td>{o[C.orderId]}</td>
                    <td>{o[C.orderType]}</td>
                    <td>{o[C.tableId] ?? ''}</td>
                    <td>{money(o[C.orderTotal])}</td>
                    <td><span className={`pill pill-${String(s).toLowerCase()}`}>{s}</span></td>
                    <td className="row-actions">
                      {next && <button onClick={() => move(o, next)}>Mark {next.toLowerCase()}</button>}
                      {s !== 'Completed' && s !== CANCELLED && <button className="ghost" onClick={() => move(o, CANCELLED)}>Cancel</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!data.length && <p className="empty">No orders yet. Place one above.</p>}
        </div>
      )}
    </>
  );
}
