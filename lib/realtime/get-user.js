import { supabase } from '@/lib/supabase/client';

/**
 * Resolves the current user identity in priority order:
 *  1. Supabase Auth session (real logged-in user)
 *  2. Guest profile stored in localStorage  (persisted across reloads)
 *  3. Fresh auto-generated guest profile      (stored to localStorage)
 *
 * Returns: { id, name, avatar, isGuest }
 */
export async function getCurrentUser() {
  // 1 — try Supabase Auth
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      return {
        id: user.id,
        name:
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.email?.split('@')[0] ||
          'User',
        avatar: user.user_metadata?.avatar_url || null,
        isGuest: false,
      };
    }
  } catch (_) {
    // Auth unavailable — fall through to guest
  }

  // 2 / 3 — guest profile (only available client-side)
  if (typeof window === 'undefined') return null;

  try {
    const stored = localStorage.getItem('focus_room_guest');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed?.id && parsed?.name) return { ...parsed, isGuest: true };
    }
  } catch (_) {}

  // Generate a new guest profile
  const adjectives = ['Quick', 'Bright', 'Sharp', 'Swift', 'Keen', 'Curious', 'Eager'];
  const nouns = ['Learner', 'Scholar', 'Student', 'Thinker', 'Mind', 'Explorer'];
  const name = `${adjectives[Math.floor(Math.random() * adjectives.length)]} ${nouns[Math.floor(Math.random() * nouns.length)]}`;
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `guest_${Math.random().toString(36).slice(2, 12)}`;

  const profile = { id, name, avatar: null, isGuest: true };

  try {
    localStorage.setItem('focus_room_guest', JSON.stringify(profile));
  } catch (_) {}

  return profile;
}
