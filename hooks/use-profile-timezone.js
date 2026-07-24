'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getProfile } from '@/lib/supabase/queries/profile';
import { parseProfileTimezone } from '@/lib/timezone';

/**
 * Hook that returns the user's IANA timezone from their profile.
 * Falls back to the browser's local timezone while loading or on error.
 */
export default function useProfileTimezone() {
  const [ianaTz, setIanaTz] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;

        const { data: profile } = await getProfile(supabase, user.id);
        if (!profile || cancelled) return;

        const tz = parseProfileTimezone(profile.timezone);
        if (!cancelled) setIanaTz(tz);
      } catch {
        // Keep browser default
      }
    }

    load();
    return () => { cancelled = true; };
  }, []);

  return ianaTz;
}
