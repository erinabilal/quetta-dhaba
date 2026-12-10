import { createClient } from '@supabase/supabase-js';
import { SB } from './config';
export const configured = Boolean(SB.url && SB.key);
export const supabase = createClient(SB.url || 'http://missing.invalid', SB.key || 'missing');
