import { useState } from 'react';
import api from '../backends';
import { Load, Table, useLoad } from '../components/Data';

export default function Payments() {
  const pay = useLoad(api.getPayments), orders = useLoad(api.getOrders);
  const [f, setF] = useState({ order_id: '', method: 'cash', reference: '' });
  const [msg, setMsg] = useState('');
  const submit = async () => {
    try { await api.createPayment({ ...f, order_id: +f.order_id }); setMsg('Payment recorded.'); pay.reload(); }
    catch (e) { setMsg(`Rejected: ${e.message}`); }
  };
  return (<>
    <h2>Payments</h2>
    <fieldset><legend>Record payment (cashier / manager)</legend><div className="row">
      <select value={f.order_id} onChange={(e) => setF({ ...f, order_id: e.target.value })}>
        <option value="">Order…</option>
        {orders.data?.filter((o) => o.status === 'Served').map((o) => <option key={o.order_id} value={o.order_id}>#{o.order_id} – {o.total_amount}</option>)}</select>
      <select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{['cash', 'card', 'online'].map((m) => <option key={m}>{m}</option>)}</select>
      <input placeholder="Reference" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
      <button className="primary" disabled={!f.order_id} onClick={submit}>Record payment</button></div></fieldset>
    {msg && <p className={msg.startsWith('Rejected') ? 'err' : 'good'}>{msg}</p>}
    <Load res={pay}>{(d) => <Table rows={d} />}</Load>
  </>);
}
