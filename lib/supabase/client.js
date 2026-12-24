import { fetchWithTimeout } from './fetch-helper';
import { createBrowserClient } from '@supabase/ssr';

import { getSupabaseConfig } from './config';

export const isSupabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/**
 * Module-level singleton so that only ONE GoTrueClient instance is ever created
 * in the browser context. Calling createClient() multiple times returns the same
 * instance, preventing the "Multiple GoTrueClient instances" warning.
 */
let browserClient = null;

export function createClient() {
  if (!browserClient) {
    const { url, anonKey } = getSupabaseConfig();
    browserClient = createBrowserClient(url, anonKey, { global: { fetch: fetchWithTimeout } });
  }
  return browserClient;
}

/**
 * Named export alias for code that imports `supabase` directly.
 * Always returns the same singleton instance.
 */
export const supabase = createClient();
