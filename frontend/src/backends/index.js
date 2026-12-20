import { MODE } from '../config';
import * as insecure from './insecure';
import * as secure from './secure';

// Pages import this and never touch Supabase directly.
const api = MODE === 'secure' ? secure : insecure;
export default api;
