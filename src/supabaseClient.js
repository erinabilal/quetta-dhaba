import { createClient } from '@supabase/supabase-js';
import { MODE, CONFIGS } from './config';

const { url, key } = CONFIGS[MODE];

export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: MODE === 'secure',
          autoRefreshToken: MODE === 'secure',
          storageKey: `quetta-auth-${MODE}`,
        },
      })
    : null;

// Separate client so the attack demo always uses the public anon key,
// even when a staff member is signed in on the main client.
export const supabaseAnon =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
          storageKey: `quetta-attack-${MODE}`,
        },
      })
    : null;
