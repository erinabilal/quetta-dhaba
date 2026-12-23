import { useState } from 'react';

const FACES = ['manager', 'chef', 'waiter1', 'waiter2', 'server', 'cashier'];
// Starting photo for each person. Click a circle in the app to change it.
const START = { 'Ghulam Mustafa': 'manager', 'Tariq Mehmood': 'chef', 'Salman Khan': 'waiter1', 'Aqeel Ahmed': 'waiter2' };

export default function Avatar({ name }) {
  const key = `face:${name}`;
  const [face, setFace] = useState(() => { try { return localStorage.getItem(key) ?? START[name] ?? ''; } catch { return START[name] ?? ''; } });
  const next = () => {
    const f = FACES[FACES.indexOf(face) + 1] || '';
    setFace(f);
    try { localStorage.setItem(key, f); } catch { /* keep it for this visit */ }
  };
  return (
    <button className="face" onClick={next} title="Change photo" aria-label={`Change photo for ${name}`}>
      {face ? <img src={`/staff/${face}.jpg`} alt={name} /> : name.slice(0, 1)}
    </button>
  );
}
