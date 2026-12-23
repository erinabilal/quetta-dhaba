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
