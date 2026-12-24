'use client';

import { useEffect } from 'react';

import { publishSignOut } from '@/lib/auth/signout-event';

export function SignOutNotice({ broadcast = false }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('notice')) return;
    url.searchParams.delete('notice');
    window.history.replaceState(window.history.state, '', url);
    if (broadcast) publishSignOut();
  }, [broadcast]);

  return <p role="status">Signed out.</p>;
}
