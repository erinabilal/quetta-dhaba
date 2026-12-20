export default function DataTable({ rows, flagCols = [], empty = 'No rows to show.', hide = [] }) {
  if (!rows?.length) return <p className="empty">{empty}</p>;
  const cols = Object.keys(rows[0]).filter((c) => !hide.includes(c));
  const show = (v) => {
    if (v == null) return <span className="null">null</span>;
    if (typeof v === 'object') return JSON.stringify(v);
    if (typeof v === 'boolean') return v ? 'yes' : 'no';
    return String(v);
  };
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c} className={flagCols.includes(c) ? 'flag' : ''}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c} className={flagCols.includes(c) ? 'flag' : ''}>{show(r[c])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
