import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

/**
 * True when both Supabase env vars are present.
 * All real-time hooks check this before subscribing.
 */
export const isSupabaseConfigured = !!(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured && typeof window !== 'undefined') {
  console.warn(
    '[FocusRoom] Supabase credentials missing.\n' +
    'Create focus-room/.env.local with:\n' +
    '  NEXT_PUBLIC_SUPABASE_URL=<your-project-url>\n' +
    '  NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>\n' +
    'Real-time features (presence, chat, whiteboard) will not function without them.'
  );
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  }
);
