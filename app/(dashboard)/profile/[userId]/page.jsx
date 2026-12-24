import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/supabase/queries/profile';
import ProfileHeader from '@/components/profile/ProfileHeader';
import ProfileStatsRow from '@/components/profile/ProfileStatsRow';
import ProfileTabs from '@/components/profile/ProfileTabs';

export const metadata = {
  title: 'Profile - AI FocusRoom',
  description: 'View study profile and activity.',
};

export default async function UserProfilePage({ params }) {
  const { userId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const isOwnProfile = user?.id === userId;

  let profile = null;
  if (userId) {
    const { data } = await getProfile(supabase, userId);
    profile = data;
  }

  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      <ProfileHeader isOwnProfile={isOwnProfile} profile={profile} />
      <ProfileStatsRow userId={userId} />
      <ProfileTabs profile={profile} />
    </div>
  );
}

