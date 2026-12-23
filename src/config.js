const env = import.meta.env;

export const ENABLE_SWITCH = env.VITE_ENABLE_SWITCH === 'true';
const DEFAULT_MODE = env.VITE_MODE === 'secure' ? 'secure' : 'insecure';

function readMode() {
  if (ENABLE_SWITCH) {
    try {
      const saved = localStorage.getItem('quetta_mode');
      if (saved === 'secure' || saved === 'insecure') return saved;
    } catch {
      /* storage unavailable, fall through */
    }
  }
  return DEFAULT_MODE;
}

export const MODE = readMode();

export function switchMode(next) {
  localStorage.setItem('quetta_mode', next);
  window.location.reload();
}

// Only the active mode's pair is used. A permanent secure deployment should
// simply not define the *_INSECURE variables.
export const CONFIGS = {
  insecure: {
    url: env.VITE_SUPABASE_URL_INSECURE,
    key: env.VITE_SUPABASE_ANON_KEY_INSECURE,
  },
  secure: {
    url: env.VITE_SUPABASE_URL_SECURE,
    key: env.VITE_SUPABASE_ANON_KEY_SECURE,
  },
};
