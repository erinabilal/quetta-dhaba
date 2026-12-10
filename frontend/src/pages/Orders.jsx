import { useState } from 'react';
import api from '../backends';
import { Load, useLoad } from '../components/Data';

const NEXT = { Pending: 'Preparing', Preparing: 'Served', Served: 'Completed' };

export default function Orders() {
  const orders = useLoad(api.getOrders), menu = useLoad(api.getMenu), cust = useLoad(api.getCustomers), tables = useLoad(api.getTables);
  const [f, setF] = useState({ customer_id: '', table_id: '', order_type: 'Dine-In' });
  const [items, setItems] = useState([]);
  const [sel, setSel] = useState({ item_id: '', quantity: 1, special_notes: '' });
  const [msg, setMsg] = useState('');

  const add = () => { if (sel.item_id) { setItems([...items, { ...sel, item_id: +sel.item_id, quantity: +sel.quantity }]); setSel({ item_id: '', quantity: 1, special_notes: '' }); } };
  const submit = async () => {
    try { await api.createOrder({ ...f, customer_id: +f.customer_id, table_id: +f.table_id, items }); setMsg('Order created.'); setItems([]); orders.reload(); }
    catch (e) { setMsg(`Rejected: ${e.message}`); }
  };
  const move = async (id, status) => {
    try { const r = await api.updateOrderStatus(id, status); setMsg(r.length ? `Order ${id} is now ${status}.` : 'Not allowed for your role.'); }
    catch (e) { setMsg(`Rejected: ${e.message}`); }
    orders.reload();
  };
  const name = (id) => menu.data?.find((m) => m.item_id === id)?.item_name;

  return (<>
    <h2>Orders</h2>
    <fieldset><legend>New order</legend>
      <div className="row">
        <select value={f.customer_id} onChange={(e) => setF({ ...f, customer_id: e.target.value })}>
          <option value="">Customer…</option>{cust.data?.map((c) => <option key={c.customer_id} value={c.customer_id}>{c.name}</option>)}</select>
        <select value={f.table_id} onChange={(e) => setF({ ...f, table_id: e.target.value })}>
          <option value="">Table…</option>{tables.data?.map((t) => <option key={t.table_id} value={t.table_id}>Table {t.table_number}{t.is_occupied ? ' (occupied)' : ''}</option>)}</select>
        <select value={f.order_type} onChange={(e) => setF({ ...f, order_type: e.target.value })}>
          {['Dine-In', 'Takeaway', 'Delivery'].map((t) => <option key={t}>{t}</option>)}</select>
      </div>
      <div className="row">
        <select value={sel.item_id} onChange={(e) => setSel({ ...sel, item_id: e.target.value })}>
          <option value="">Menu item…</option>{menu.data?.filter((m) => m.is_available).map((m) => <option key={m.item_id} value={m.item_id}>{m.item_name} ({m.price})</option>)}</select>
        <input type="number" min="1" style={{ width: 70 }} value={sel.quantity} onChange={(e) => setSel({ ...sel, quantity: e.target.value })} />
        <input placeholder="Notes" value={sel.special_notes} onChange={(e) => setSel({ ...sel, special_notes: e.target.value })} />
        <button onClick={add}>Add item</button>
      </div>
      {items.length > 0 && <ul>{items.map((i, n) => <li key={n}>{i.quantity} × {name(i.item_id)} {i.special_notes && `– ${i.special_notes}`}</li>)}</ul>}
      <button className="primary" disabled={!f.customer_id || !f.table_id || !items.length} onClick={submit}>Place order</button>
    </fieldset>
    {msg && <p className={msg.startsWith('Rejected') || msg.startsWith('Not') ? 'err' : 'good'}>{msg}</p>}
    <Load res={orders}>{(d) => (<div className="scroll"><table>
      <thead><tr><th>#</th><th>Customer</th><th>Table</th><th>Waiter</th><th>Type</th><th>Total</th><th>Status</th><th /></tr></thead>
      <tbody>{d.map((o) => (<tr key={o.order_id}>
        <td>{o.order_id}</td><td>{o.customer?.name}</td><td>{o.restaurant_table?.table_number}</td><td>{o.employee?.name}</td>
        <td>{o.order_type}</td><td>{o.total_amount}</td><td><span className={`pill ${o.status}`}>{o.status}</span></td>
        <td>{NEXT[o.status] && <button onClick={() => move(o.order_id, NEXT[o.status])}>→ {NEXT[o.status]}</button>}
            {['Pending', 'Preparing'].includes(o.status) && <button onClick={() => move(o.order_id, 'Cancelled')}>Cancel</button>}</td>
      </tr>))}</tbody></table></div>)}</Load>
  </>);
}
