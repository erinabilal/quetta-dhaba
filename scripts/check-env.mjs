import { loadEnv } from 'vite';

const env = loadEnv('development', process.cwd(), 'VITE_');
const mode = env.VITE_MODE === 'secure' ? 'SECURE' : 'INSECURE';
const modes = env.VITE_ENABLE_SWITCH === 'true' ? ['INSECURE', 'SECURE'] : [mode];
const missing = modes.flatMap((m) => [`VITE_SUPABASE_URL_${m}`, `VITE_SUPABASE_ANON_KEY_${m}`]).filter((k) => !env[k]);
if (missing.length) {
  console.error(`\nMissing in frontend/.env.local:\n  ${missing.join('\n  ')}\n`);
  process.exit(1);
}
