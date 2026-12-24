import { useState } from 'react';
import api from '../backends';
import { useAsync, money } from '../hooks';
import DataTable from '../components/DataTable';
import { Loading, ErrorBox, PageHead } from '../components/Status';
import { MODE } from '../config';
import { C, PAY_METHODS, CANCELLED } from '../schema';

export default function Payments() {
  const payments = useAsync(() => api.getPayments(), []);
  const orders = useAsync(() => api.getOrders(), []);
  const [orderId, setOrderId] = useState('');
  const [method, setMethod] = useState(PAY_METHODS[0]);
  const [reference, setReference] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const paid = new Set((payments.data || []).map((p) => String(p[C.orderId])));
  const open = (orders.data || []).filter((o) => {
    if (paid.has(String(o[C.orderId])) || o[C.orderStatus] === CANCELLED) return false;
    if (MODE === 'secure') return o[C.orderStatus] === 'Served' || o[C.orderStatus] === 'Completed';
    return true;
  });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.createPayment({ order_id: orderId, method, reference });
      setMsg({ ok: true, text: 'Payment recorded.' });
      setOrderId('');
      setReference('');
      payments.reload();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead title="Payments"><button onClick={payments.reload}>Refresh</button></PageHead>
      <details className="panel" open>
        <summary>Record payment</summary>
        <form onSubmit={submit} className="form-grid">
          <label>Order
            <select value={orderId} onChange={(e) => setOrderId(e.target.value)} required>
              <option value="">Choose an unpaid order</option>
              {open.map((o) => (
                <option key={o[C.orderId]} value={o[C.orderId]}>#{o[C.orderId]} ({money(o[C.orderTotal])})</option>
              ))}
            </select>
          </label>
          <label>Method
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAY_METHODS.map((m) => <option key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}</option>)}
            </select>
          </label>
          <label>Reference
            <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Receipt or transaction no." />
          </label>
          <div className="form-foot">
            <span className="muted small">The amount is taken from the order total.</span>
            <button type="submit" className="primary" disabled={busy || !orderId}>{busy ? 'Saving...' : 'Record payment'}</button>
          </div>
          {msg && <p className={msg.ok ? 'ok' : 'bad'} role="status">{msg.text}</p>}
        </form>
      </details>
      <ErrorBox error={payments.error} onRetry={payments.reload} />
      {payments.loading && <Loading />}
      {payments.data && <DataTable rows={payments.data} empty="No payments recorded yet." />}
    </>
  );
}
