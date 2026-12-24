import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/supabase/queries/profile';
import ProfileHeader from '@/components/profile/ProfileHeader';
import ProfileStatsRow from '@/components/profile/ProfileStatsRow';
import ProfileTabs from '@/components/profile/ProfileTabs';

export const metadata = {
  title: 'Profile - AI FocusRoom',
  description: 'Your study profile and activity.',
};

export default async function OwnProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let profile = null;
  if (user?.id) {
    const { data } = await getProfile(supabase, user.id);
    profile = data;
  }

  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      <ProfileHeader isOwnProfile={true} profile={profile} />
      <ProfileStatsRow userId={user?.id} />
      <ProfileTabs profile={profile} />
    </div>
  );
}

