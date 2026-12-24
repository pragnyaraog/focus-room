import { fetchWithTimeout } from './fetch-helper';
import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './config.js';

export function createAdminClient() {
  const { url } = getSupabaseConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key?.trim() || /\s/.test(key)) throw new Error('Configure SUPABASE_SERVICE_ROLE_KEY.');

  return createClient(url, key, {
    global: { fetch: fetchWithTimeout },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
