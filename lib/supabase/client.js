import { createBrowserClient } from '@supabase/ssr';
import { fetchWithTimeout } from './fetch-helper';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';

/**
 * True when both Supabase env vars are present.
 * All real-time hooks check this before subscribing.
 */
export const isSupabaseConfigured = !!(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

if (!isSupabaseConfigured && typeof window !== 'undefined') {
  console.warn(
    '[FocusRoom] Supabase credentials missing.\n' +
    'Create focus-room/.env.local with:\n' +
    '  NEXT_PUBLIC_SUPABASE_URL=<your-project-url>\n' +
    '  NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>\n' +
    'Real-time features (presence, chat, whiteboard) will not function without them.'
  );
}

/**
 * Module-level singleton so that only ONE GoTrueClient instance is ever created
 * in the browser context. Calling createClient() multiple times returns the same
 * instance, preventing the "Multiple GoTrueClient instances" warning.
 */
let browserClient = null;

export function createClient() {
  if (!browserClient) {
    browserClient = createBrowserClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        global: {
          fetch: fetchWithTimeout,
        },
      }
    );
  }
  return browserClient;
}

/**
 * Named export alias for code that imports `supabase` directly.
 * Always returns the same singleton instance.
 */
export const supabase = createClient();
