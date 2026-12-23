import { useState } from 'react';
import Avatar from './Avatar.jsx';

const nice = (c) => c.replaceAll('_', ' ');
const show = (v) => (v == null ? 'null' : typeof v === 'object' ? JSON.stringify(v) : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v));

export default function DataTable({ rows, flagCols = [], empty = 'Nothing to show yet.', hide = [], faces = false }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  if (!rows?.length) return <p>{empty}</p>;
  const cols = Object.keys(rows[0]).filter((c) => !hide.includes(c));
  const list = rows.filter((r) => Object.values(r).join(' ').toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <input type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="cards">
        {list.map((r, i) => {
          const title = r.name || r.full_name || (r.method ? `${r.method} payment` : `#${r[cols[0]]}`);
          const shown = open === i ? cols : cols.slice(0, 4);
          return (
            <article className="card" key={i}>
              {faces ? <Avatar key={title} name={String(title)} /> : <span className="avatar" aria-hidden="true">{String(r.name || r.full_name || r.method || '#').slice(0, 1)}</span>}
              <h3>{title}</h3>
              <dl>
                {[...new Set([...shown, ...flagCols.filter((c) => cols.includes(c))])].map((c) => (
                  <div key={c} className={flagCols.includes(c) ? 'flag' : ''}><dt>{nice(c)}</dt><dd>{show(r[c])}</dd></div>
                ))}
              </dl>
              {cols.length > 4 && <button onClick={() => setOpen(open === i ? null : i)}>{open === i ? 'Show less' : 'Show more'}</button>}
            </article>
          );
        })}
      </div>
    </>
  );
}
