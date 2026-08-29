import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/supabase/queries/profile';
import SettingsShell from '@/components/settings/SettingsShell';

export const metadata = {
  title: 'Settings - Studyroom',
  description: 'Manage your account settings and preferences.',
};

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let profile = null;
  if (user?.id) {
    const { data } = await getProfile(supabase, user.id);
    profile = data;
  }

  return (
    <SettingsShell
      initialProfile={profile}
      userId={user?.id || null}
      userEmail={user?.email || null}
    />
  );
}

