import api from '../backends';
import { useAsync, money } from '../hooks';
import DataTable from '../components/DataTable';
import { Loading, ErrorBox, PageHead } from '../components/Status';

export default function Reports() {
  const { data, error, loading, reload } = useAsync(() => api.getReports(), []);
  const max = Math.max(1, ...(data?.live || []).map((d) => d.revenue));
  return (
    <>
      <PageHead title="Reports"><button onClick={reload}>Refresh</button></PageHead>
      <ErrorBox error={error} onRetry={reload} />
      {loading && <Loading />}
      {data && (
        <>
          <section className="section">
            <h2>Revenue by day (from orders)</h2>
            {data.live.length ? (
              <ul className="bars">
                {data.live.slice(0, 14).map((d) => (
                  <li key={d.day}>
                    <span className="bar-day">{d.day}</span>
                    <span className="bar-track"><span className="bar-fill" style={{ width: `${(d.revenue / max) * 100}%` }} /></span>
                    <span className="bar-val">{money(d.revenue)} <span className="muted small">({d.orders} orders)</span></span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">No dated orders to summarise.</p>
            )}
          </section>
          <section className="section">
            <h2>Stored daily report</h2>
            <DataTable rows={data.daily} empty="daily_report is empty." />
          </section>
        </>
      )}
    </>
  );
}
