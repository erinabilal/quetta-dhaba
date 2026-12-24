import { useState } from 'react';
import api from '../backends';
import { ATTACKS } from '../backends/attacks';
import { CONFIGS, MODE } from '../config';
import { PageHead } from '../components/Status';

function maskKey(k) {
  if (!k) return '(not set)';
  return `${k.slice(0, 12)}...${k.slice(-6)}`;
}

export default function AttackDemo() {
  const [results, setResults] = useState({});
  const [running, setRunning] = useState(null);
  const [revealHidden, setRevealHidden] = useState(false);
  const [hiddenResult, setHiddenResult] = useState(null);
  const cfg = CONFIGS[MODE];

  async function run(id) {
    setRunning(id);
    const r = await api.runAttack(id);
    setResults((prev) => ({ ...prev, [id]: r }));
    setRunning(null);
  }

  async function runAll() {
    for (const a of ATTACKS) {
      // sequential on purpose: each attack creates and cleans up its own demo rows
      // eslint-disable-next-line no-await-in-loop
      await run(a.id);
    }
  }

  const tally = Object.values(results).reduce(
    (t, r) => ({ ...t, [r.verdict]: (t[r.verdict] || 0) + 1 }),
    {},
  );

  return (
    <>
      <PageHead title="Attack demo">
        <button className="primary" onClick={runAll} disabled={running !== null}>Run all</button>
      </PageHead>
      <p className="muted lead">
        Each button replays one baseline test against the {MODE} backend using the public anon key, even if a staff member is signed in. Attacks work on demo rows they create and remove.
      </p>
      {Object.keys(results).length > 0 && (
        <p className="tally" role="status">
          <span className="v-vuln">{tally.VULNERABLE || 0} vulnerable</span>
          <span className="v-block">{tally.BLOCKED || 0} blocked</span>
          {tally.ERROR ? <span className="v-err">{tally.ERROR} errors</span> : null}
        </p>
      )}

      <ul className="attacks">
        {ATTACKS.map((a) => {
          const r = results[a.id];
          return (
            <li key={a.id} className={r ? `res-${r.verdict.toLowerCase()}` : ''}>
              <div className="attack-main">
                <span className="attack-id">{a.id}</span>
                <div>
                  <p className="attack-label">{a.label}</p>
                  <p className="muted small">{a.principle}</p>
                  {r && <p className="attack-detail">{r.detail} <span className="muted small">({r.ms} ms)</span></p>}
                </div>
              </div>
              <div className="attack-side">
                {r && <span className={`verdict v-${r.verdict.toLowerCase()}`}>{r.verdict}</span>}
                <button onClick={() => run(a.id)} disabled={running !== null}>{running === a.id ? 'Running...' : 'Run'}</button>
              </div>
            </li>
          );
        })}
      </ul>

      <section className="section">
        <h2>UI hiding is not security</h2>
        <p className="muted">
          The manager-only button below is rendered but hidden with <code>display: none</code>. It still calls the same API, so removing the style in DevTools is enough to use it.
        </p>
        <label className="check">
          <input type="checkbox" checked={revealHidden} onChange={(e) => setRevealHidden(e.target.checked)} />
          Pretend I opened DevTools and removed display: none
        </label>
        <button
          style={{ display: revealHidden ? 'inline-block' : 'none' }}
          className="danger"
          onClick={async () => setHiddenResult(await api.runAttack('I8'))}
        >
          Manager only: apply 99% discount
        </button>
        {hiddenResult && (
          <p className={`verdict-line v-${hiddenResult.verdict.toLowerCase()}`}>
            {hiddenResult.verdict}: {hiddenResult.detail}
          </p>
        )}
      </section>

      {MODE === 'insecure' && (
        <section className="section">
          <h2>The key is in the browser</h2>
          <p className="muted">
            Open the Network tab and reload: every request to Supabase carries this key in the <code>apikey</code> header. That is normal for an anon key, which is why the database has to enforce access, not the UI.
          </p>
          <p><code>{maskKey(cfg.key)}</code></p>
        </section>
      )}
    </>
  );
}
