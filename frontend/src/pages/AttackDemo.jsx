import { useRef, useState } from 'react';
import { attacks } from '../attacks';
import { MODE } from '../config';
import api from '../backends';

export default function AttackDemo() {
  const [res, setRes] = useState({}), [hid, setHid] = useState('');
  const hidden = useRef(null);
  const run = async (a) => { setRes((r) => ({ ...r, [a.id]: '…' })); let v; try { v = await a.run(); } catch { v = 'ERROR'; } setRes((r) => ({ ...r, [a.id]: v })); };
  const all = async () => { for (const a of attacks) await run(a); };
  const discount = async () => { try { setHid(`Server accepted: new total ${await rpc()}`); } catch (e) { setHid(`Server refused: ${e.message}`); } };
  const rpc = async () => { const { supabase } = await import('../supabaseClient'); const { data, error } = await supabase.rpc('apply_discount', { p_order_id: 2, p_percent: 99 }); if (error) throw error; return data; };
  return (<>
    <h2>Attack demo ({MODE})</h2>
    <p className="warn">These requests are real and some change data on the {MODE} project (orders 1, 7, 9, 10 and report 1). Run on demo data only, and reset the insecure project afterwards. Attacks run as an anonymous visitor using only the public anon key.</p>
    <button className="primary" onClick={all}>Run all</button>
    <div className="scroll"><table><thead><tr><th>ID</th><th>Attack</th><th>Principle</th><th>Result</th><th /></tr></thead>
      <tbody>{attacks.map((a) => (<tr key={a.id}><td>{a.id}</td><td>{a.label}</td><td>{a.principle}</td>
        <td><span className={`pill ${res[a.id]}`}>{res[a.id] || '–'}</span></td><td><button onClick={() => run(a)}>Run</button></td></tr>))}</tbody></table></div>
    <h3>Hiding a button is not security</h3>
    <button ref={hidden} style={{ display: 'none' }} onClick={discount}>Manager only: 99% discount</button>
    <p className="muted">The manager button above is <code>display:none</code>. Anyone can still trigger it from the console; only the server decides.</p>
    <button onClick={() => hidden.current.click()}>Click the hidden button</button> {hid && <p>{hid}</p>}
  </>);
}
