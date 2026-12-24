import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/supabase/queries/profile';
import SettingsShell from '@/components/settings/SettingsShell';

export const metadata = {
  title: 'Settings - AI FocusRoom',
  description: 'Manage your account settings and preferences.',
};

export default async function SettingsPage({ searchParams }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: verified } = user ? await supabase.auth.getClaims() : { data: null };
  const sessionReference = verified?.claims?.sub === user?.id && typeof verified?.claims?.session_id === 'string'
    ? verified.claims.session_id.slice(-8) : null;
  let profile = null;
  if (user?.id) {
    const { data } = await getProfile(supabase, user.id);
    profile = data;
  }

  return (
    <SettingsShell
      sessionReference={sessionReference}
      initialSection={(await searchParams).security ? 'security' : 'profile'}
      initialProfile={profile}
      userId={user?.id || null}
      userEmail={user?.email || null}
    />
  );
}

