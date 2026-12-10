const env = import.meta.env;
export const SWITCH = env.VITE_ENABLE_SWITCH === 'true';
export function getMode() {
  if (SWITCH) { const m = sessionStorage.getItem('mode'); if (m) return m; }
  return env.VITE_MODE === 'secure' ? 'secure' : 'insecure';
}
export function setMode(m) { sessionStorage.setItem('mode', m); location.reload(); }
export const MODE = getMode();
export const SB = MODE === 'secure'
  ? { url: env.VITE_SUPABASE_URL_SECURE, key: env.VITE_SUPABASE_ANON_KEY_SECURE }
  : { url: env.VITE_SUPABASE_URL_INSECURE, key: env.VITE_SUPABASE_ANON_KEY_INSECURE };
