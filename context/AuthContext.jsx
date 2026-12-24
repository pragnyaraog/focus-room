"use client";

import React, { createContext, useContext, useEffect } from "react";

import { useRouter } from 'next/navigation';
import { createSignOutListener } from '@/lib/auth/signout-event';
import { createClient } from '@/lib/supabase/client';

const AuthContext = createContext({
  user: null,
  profile: null,
});

export function AuthProvider({ user, profile, children }) {
  const router = useRouter();
  useEffect(() => {
    const auth = createClient().auth;
    const signOut = createSignOutListener({
      storage: () => window.localStorage,
      stopRefresh: () => { void auth.stopAutoRefresh().catch(() => {}); },
      goToLogin: () => window.location.replace('/login'),
    });
    const root = document.documentElement;
    let previousVisibility;
    const onPageHide = (event) => {
      if (!event.persisted) return;
      previousVisibility = root.style.visibility;
      root.style.visibility = 'hidden';
    };
    const onPageShow = (event) => {
      if (event.persisted) window.location.reload();
    };
    const onStorage = (event) => {
      if (previousVisibility === undefined) signOut.onStorage(event);
    };
    const onVisibilityChange = () => {
      if (previousVisibility === undefined && document.visibilityState === 'visible' && !signOut.isLeaving()) router.refresh();
    };
    document.addEventListener('visibilitychange', onVisibilityChange, true);
    window.addEventListener('storage', onStorage);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      if (previousVisibility !== undefined) return;
      if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && user?.id && !session)) signOut.leave();
      else if (signOut.isLeaving()) return;
      else if (event === 'USER_UPDATED' || event === 'MFA_CHALLENGE_VERIFIED' ||
          (event === 'SIGNED_IN' && session?.user?.id !== user?.id)) router.refresh();
    });
    return () => {
      subscription.unsubscribe();
      document.removeEventListener('visibilitychange', onVisibilityChange, true);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      if (previousVisibility !== undefined) root.style.visibility = previousVisibility;
    };
  }, [router, user?.id]);
  return (
    <AuthContext.Provider value={{ user, profile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
