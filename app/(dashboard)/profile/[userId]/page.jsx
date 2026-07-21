import React from 'react';
import ProfileHeader from '@/components/profile/ProfileHeader';
import ProfileStatsRow from '@/components/profile/ProfileStatsRow';
import ProfileTabs from '@/components/profile/ProfileTabs';

export const metadata = {
  title: 'Profile - Studyroom',
  description: 'View study profile and activity.',
};

export default function UserProfilePage({ params }) {
  // In a real app, we would fetch user data based on params.userId
  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      <ProfileHeader isOwnProfile={false} />
      <ProfileStatsRow />
      <ProfileTabs />
    </div>
  );
}
