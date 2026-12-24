'use client';

import { useState } from 'react';
import { publishSignOut } from '@/lib/auth/signout-event';

let signingOut = false;

export function useSignOut(beforeSignOut) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function signOut() {
    if (signingOut) return;
    signingOut = true;
    setPending(true);
    setError('');

    try {
      await beforeSignOut?.();
      // CORS mode preserves Origin on same-origin POSTs under no-referrer.
      // The relative URL and redirect policy keep the request on this origin.
      const response = await fetch('/auth/signout', {
        method: 'POST',
        mode: 'cors',
        credentials: 'same-origin',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      });
      if (response.status === 204) {
        publishSignOut();
        window.location.replace('/login?notice=local-signed-out');
        return;
      }
      setError(response.status === 403
        ? 'Sign-out was blocked. Open AI FocusRoom at its configured address and try again.'
        : 'Could not confirm sign-out. Try again.');
    } catch {
      setError('Could not confirm sign-out. Check your connection and try again.');
    }
    signingOut = false;
    setPending(false);
  }

  return { signOut, pending, error };
}

export function SignOutForm({ children = 'Sign out', className }) {
  const { signOut, pending, error } = useSignOut();
  return <div>
    <button type="button" onClick={signOut} disabled={pending} className={className}>
      {pending ? 'Signing out…' : children}
    </button>
    {error && <p role="alert" className="px-2 py-1 text-xs text-red-300">{error}</p>}
  </div>;
}
