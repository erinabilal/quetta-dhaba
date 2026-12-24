import { useEffect, useState } from 'react';
import api from '../backends';
import { useAuth } from '../auth.jsx';
import { useAsync, labelOf, money } from '../hooks';
import { Loading, ErrorBox, PageHead } from '../components/Status';
import { C, T, ORDER_TYPES, STATUS_FLOW, CANCELLED } from '../schema';
import { selectAll } from '../backends/common';
import { Dish } from '../food';

function NewOrder({ onCreated, needStaff }) {
  const menu = useAsync(() => api.getMenu(), []);
  const customers = useAsync(() => api.getCustomers().catch(() => []), []);
  const tables = useAsync(() => api.getTables(), []);
  const staff = useAsync(() => (needStaff ? api.getStaff() : Promise.resolve([])), [needStaff]);
  const [customerId, setCustomerId] = useState('');
  const [tableId, setTableId] = useState(() => sessionStorage.getItem('table') || '');
  const [employeeId, setEmployeeId] = useState('');
  const [type, setType] = useState(ORDER_TYPES[0]);
  const [lines, setLines] = useState(() => JSON.parse(sessionStorage.getItem('cart') || '[]'));
  useEffect(() => sessionStorage.setItem('cart', JSON.stringify(lines)), [lines]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const item = (id) => (menu.data || []).find((m) => String(m[C.itemId]) === String(id));
  const add = (id) => setLines((ls) => (ls.some((l) => String(l.item_id) === String(id))
    ? ls.map((l) => (String(l.item_id) === String(id) ? { ...l, quantity: Number(l.quantity) + 1 } : l))
    : [...ls, { item_id: id, quantity: 1, special_notes: '' }]));
  const setLine = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const step = (i, d) => (Number(lines[i].quantity) + d < 1 ? setLines(lines.filter((_, j) => j !== i)) : setLine(i, { quantity: Number(lines[i].quantity) + d }));
  const price = (id) => Number((menu.data || []).find((m) => String(m[C.itemId]) === String(id))?.[C.price]) || 0;
  const total = lines.reduce((s, l) => s + price(l.item_id) * (Number(l.quantity) || 0), 0);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const order = await api.createOrder({
        customer_id: customerId,
        table_id: tableId,
        employee_id: needStaff ? employeeId : undefined,
        order_type: type,
        items: lines.map((l) => ({ ...l, item_id: isNaN(l.item_id) ? l.item_id : Number(l.item_id) })),
      });
      setMsg({ ok: true, text: `Order ${order[C.orderId]} created.` });
      setLines([]);
      sessionStorage.removeItem('cart');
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
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
            <option value="">Choose a customer</option>
            {(customers.data || []).map((c, i) => (
              <option key={i} value={c[C.customerId]}>{labelOf(c, C.customerId)}</option>
            ))}
          </select>
        </label>
        <label>Table
          <select value={tableId} onChange={(e) => setTableId(e.target.value)} required>
            <option value="">Choose a table</option>
            {(tables.data || []).map((t, i) => (
              <option key={i} value={t[C.tableId]}>{labelOf(t, C.tableId) || `Table ${t[C.tableId]}`}</option>
            ))}
          </select>
        </label>
        {needStaff && (
          <label>Staff
            <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} required>
              <option value="">Choose staff</option>
              {(staff.data || []).map((s, i) => (
                <option key={i} value={s[C.employeeId]}>{labelOf(s, C.employeeId)}</option>
              ))}
            </select>
          </label>
        )}
        <label>Order type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {ORDER_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>

        <div className="builder">
          <div className="picker">
            {(menu.data || []).filter((m) => m.is_available).map((m) => (
              <button type="button" key={m[C.itemId]} onClick={() => add(m[C.itemId])}>
                <Dish name={m.item_name} /><b>{m.item_name}</b><span>{money(m[C.price])}</span>
              </button>
            ))}
          </div>
          <div className="ticket">
            <h2>Your order</h2>
            {!lines.length && <p>Tap a dish to add it.</p>}
            {lines.map((l, i) => (
              <div className="line" key={l.item_id}>
                <Dish name={item(l.item_id)?.item_name} />
                <div>
                  <b>{item(l.item_id)?.item_name}</b>
                  <input placeholder="Notes, e.g. less spicy" value={l.special_notes} onChange={(e) => setLine(i, { special_notes: e.target.value })} aria-label="Special notes" />
                </div>
                <span className="qty">
                  <button type="button" onClick={() => step(i, -1)} aria-label="Remove one">−</button>
                  {l.quantity}
                  <button type="button" onClick={() => step(i, 1)} aria-label="Add one">+</button>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="form-foot">
          <span className="total">Total {money(total)}</span>
          <button type="submit" className="primary" disabled={busy || !lines.length || !customerId || !tableId || (needStaff && !employeeId)}>{busy ? 'Saving...' : 'Place order'}</button>
        </div>
        {msg && <p className={msg.ok ? 'ok' : 'bad'} role="status">{msg.text}</p>}
      </form>
    </details>
  );
}

export default function Orders() {
  const { mode, role } = useAuth();
  const canPlace = mode !== 'secure' || role === 'waiter' || role === 'manager';
  const { data, error, loading, reload } = useAsync(() => api.getOrders(), []);
  const [msg, setMsg] = useState(null);
  const [filter, setFilter] = useState('All');
  const items = useAsync(() => selectAll(T.orderItems).catch(() => []), [data]);
  const menu = useAsync(() => api.getMenu(), []);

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
      {canPlace && <NewOrder onCreated={reload} needStaff={mode !== 'secure'} />}
      <ErrorBox error={error} onRetry={reload} />
      {msg && <p className="bad" role="alert">{msg}</p>}
      {loading && <Loading />}
      <div className="filters">
        {['All', ...STATUS_FLOW, CANCELLED].map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}
      </div>
      <div className="cards">
        {(data || []).filter((o) => filter === 'All' || o[C.orderStatus] === filter).map((o) => {
          const s = o[C.orderStatus];
          const next = nextOf(s);
          const mine = (items.data || []).filter((l) => l[C.orderId] === o[C.orderId]);
          return (
            <article className="card" key={o[C.orderId]}>
              <h3>Order #{o[C.orderId]}</h3>
              <p>{o[C.orderType]}{o[C.tableId] ? `, table ${o[C.tableId]}` : ''}</p>
              {mine.map((l, k) => {
                const name = menu.data?.find((m) => m[C.itemId] === l[C.itemId])?.item_name || `Item ${l[C.itemId]}`;
                return <div className="row" key={k}><Dish name={name} /><span>{l[C.quantity]} × {name}</span></div>;
              })}
              <ol className="steps">
                {STATUS_FLOW.map((x, k) => <li key={x} className={STATUS_FLOW.indexOf(s) >= k ? 'done' : ''}>{x}</li>)}
              </ol>
              <strong>{money(o[C.orderTotal])}{s === CANCELLED ? ' (cancelled)' : ''}</strong>
              <div className="row">
                {next && <button className="primary" onClick={() => move(o, next)}>Mark {next.toLowerCase()}</button>}
                {s !== 'Completed' && s !== CANCELLED && <button onClick={() => move(o, CANCELLED)}>Cancel</button>}
              </div>
            </article>
          );
        })}
      </div>
      {data && !data.length && <p>{canPlace ? 'No orders yet. Place one above.' : 'No orders yet.'}</p>}
    </>
  );
}
