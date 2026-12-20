import api from '../backends';
import { useAsync } from '../hooks';
import DataTable from '../components/DataTable';
import { Loading, ErrorBox, PageHead } from '../components/Status';
import { C } from '../schema';

export default function Customers() {
  const { data, error, loading, reload } = useAsync(() => api.getCustomers(), []);
  const exposes = (data || []).some((r) => C.phone in r);
  return (
    <>
      <PageHead title="Customers"><button onClick={reload}>Refresh</button></PageHead>
      {exposes && (
        <p className="callout bad-callout">Phone numbers are visible to this session. Secure mode hides them from waiters and anonymous users.</p>
      )}
      <ErrorBox error={error} onRetry={reload} />
      {loading && <Loading />}
      {data && <DataTable rows={data} flagCols={[C.phone]} />}
    </>
  );
}
