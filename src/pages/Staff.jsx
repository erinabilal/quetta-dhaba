import api from '../backends';
import { useAuth } from '../auth.jsx';
import { useAsync } from '../hooks';
import DataTable from '../components/DataTable';
import { Loading, ErrorBox, PageHead } from '../components/Status';
import { C } from '../schema';

export default function Staff() {
  const { mode, role } = useAuth();
  const staff = useAsync(() => api.getStaff(), []);
  const showComp = mode === 'secure' && role === 'manager';
  const comp = useAsync(() => (showComp ? api.getCompensation() : Promise.resolve(null)), [showComp]);
  const leaking = (staff.data || []).some((r) => C.salary in r);

  return (
    <>
      <PageHead title="Staff"><button onClick={staff.reload}>Refresh</button></PageHead>
      {leaking && (
        <p className="callout bad-callout">
          The roster includes a salary column for everyone who can open this page. Secure mode moves pay into a manager-only table.
        </p>
      )}
      <ErrorBox error={staff.error} onRetry={staff.reload} />
      {staff.loading && <Loading />}
      {staff.data && <DataTable faces rows={staff.data} flagCols={[C.salary, C.phone, C.address]} />}

      {showComp && (
        <section className="section">
          <h2>Compensation (manager only)</h2>
          <ErrorBox error={comp.error} onRetry={comp.reload} />
          {comp.loading && <Loading />}
          {comp.data && <DataTable rows={comp.data} />}
        </section>
      )}
    </>
  );
}
