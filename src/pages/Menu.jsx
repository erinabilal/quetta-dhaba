import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../backends';
import { useAsync, money } from '../hooks';
import { Loading, ErrorBox } from '../components/Status';
import { C } from '../schema';
import { Dish } from '../food';

const read = (k) => { try { return JSON.parse(sessionStorage.getItem(k)) || []; } catch { return []; } };

export default function Menu() {
  const { data, error, loading, reload } = useAsync(() => api.getMenu(), []);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [sort, setSort] = useState('name');
  const [spicy, setSpicy] = useState(false);
  const [favs, setFavs] = useState(() => read('favs'));
  const [cart, setCart] = useState(() => read('cart'));
  const go = useNavigate();
  const [open, setOpen] = useState(null);

  const save = (key, set, v) => { set(v); sessionStorage.setItem(key, JSON.stringify(v)); };
  const qty = (id) => cart.find((l) => l.item_id === id)?.quantity || 0;
  const change = (id, d) => save('cart', setCart, [
    ...cart.filter((l) => l.item_id !== id),
    ...(qty(id) + d > 0 ? [{ item_id: id, quantity: qty(id) + d, special_notes: '' }] : []),
  ]);
  const all = data || [];
  const rows = all
    .filter((m) => (cat === 'All' || m.category === cat) && (!spicy || m.is_spicy)
      && `${m.item_name} ${m.item_desc}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === 'name' ? a.item_name.localeCompare(b.item_name) : (a[C.price] - b[C.price]) * (sort === 'low' ? 1 : -1)));
  const count = cart.reduce((s, l) => s + l.quantity, 0);
  const total = cart.reduce((s, l) => s + l.quantity * Number(all.find((m) => m[C.itemId] === l.item_id)?.[C.price] || 0), 0);

  return (
    <div className="menu">
      <header className="menu-hero">
        <div>
          <h1>Craving something?</h1>
          <p>Karahi, naan and chai from Quetta Darbar.</p>
          <input type="search" placeholder="Search dishes" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="plates">
          <img src="/food/thali.jpg" alt="Thali" />
          <img src="/food/chapli.jpg" alt="Chapli kebab" />
          <img src="/food/gulab.jpg" alt="Gulab jamun" />
        </div>
      </header>
      <ErrorBox error={error} onRetry={reload} />
      {loading && <Loading />}
      <div className="filters">
        {['All', ...new Set(all.map((m) => m.category))].map((c) => (
          <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>
        ))}
        <button className={spicy ? 'on' : ''} aria-pressed={spicy} onClick={() => setSpicy(!spicy)}>Spicy only</button>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="name">Name</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option>
        </select>
      </div>
      <ul className="dishes">
        {rows.map((m) => {
          const id = m[C.itemId];
          const fav = favs.includes(id);
          return (
            <li key={id}>
              <button className="pic" onClick={() => setOpen(m)} aria-label={`About ${m.item_name}`}><Dish name={m.item_name} /></button>
              <button className="heart" aria-label="Favourite" aria-pressed={fav}
                onClick={() => save('favs', setFavs, fav ? favs.filter((f) => f !== id) : [...favs, id])}>{fav ? '♥' : '♡'}</button>
              <h3>{m.item_name}</h3>
              <p>{m.item_desc}</p>
              <div className="buy">
                <strong>{money(m[C.price])}</strong>
                {!m.is_available ? <span>Sold out</span> : qty(id) ? (
                  <span><button onClick={() => change(id, -1)} aria-label="Remove one">−</button> {qty(id)} <button onClick={() => change(id, 1)} aria-label="Add one">+</button></span>
                ) : <button className="add" onClick={() => change(id, 1)}>Add</button>}
              </div>
            </li>
          );
        })}
      </ul>
      {data && !rows.length && <p>No dishes match. Clear the search or choose All.</p>}
      {open && (
        <div className="overlay" onClick={() => setOpen(null)}>
          <div className="sheet" role="dialog" aria-label={open.item_name} onClick={(e) => e.stopPropagation()}>
            <Dish name={open.item_name} />
            <h2>{open.item_name}</h2>
            <p>{open.item_desc}</p>
            <p>{open.category}, ready in about {open.preparation_time} minutes{open.is_spicy ? ', spicy' : ''}</p>
            <div className="buy">
              <button onClick={() => setOpen(null)}>Close</button>
              {open.is_available && <button className="primary" onClick={() => { change(open[C.itemId], 1); setOpen(null); }}>Add for {money(open[C.price])}</button>}
            </div>
          </div>
        </div>
      )}
      {count > 0 && (
        <button className="cart-bar" onClick={() => go('/orders')}>Review order: {count} {count === 1 ? 'item' : 'items'}, {money(total)}</button>
      )}
    </div>
  );
}
