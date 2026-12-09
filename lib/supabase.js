import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './env';

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Supabase keys missing. Copy .env.local.example to .env.local and fill it in.');
}

export const supabase = createClient(SUPABASE_URL || 'http://localhost', SUPABASE_KEY || 'missing-key');
