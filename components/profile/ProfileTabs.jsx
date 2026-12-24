"use client";

import React from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import OverviewTab from './OverviewTab';
import ActivityTab from './ActivityTab';
import AnalyticsTab from './AnalyticsTab';
import AchievementsTab from './AchievementsTab';

export default function ProfileTabs({ isLoading = false, profile = null }) {
  const userId = profile?.id || null;

  if (isLoading) {
    return (
      <div className="mt-8">
        <div className="flex gap-6 border-b border-[#2A2D33] pb-3 mb-6">
          <div className="h-4 w-16 bg-[#1D1D22] animate-pulse rounded" />
          <div className="h-4 w-16 bg-[#1D1D22] animate-pulse rounded" />
          <div className="h-4 w-16 bg-[#1D1D22] animate-pulse rounded" />
        </div>
        <div className="space-y-6">
          <div className="h-4 w-24 bg-[#1D1D22] animate-pulse rounded" />
          <div className="flex gap-2">
             <div className="h-8 w-20 bg-[#1D1D22] animate-pulse rounded-full" />
             <div className="h-8 w-20 bg-[#1D1D22] animate-pulse rounded-full" />
          </div>
          <div className="h-24 w-full bg-[#1D1D22] animate-pulse rounded-xl mt-6" />
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8 pb-12">
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="achievements">Achievements</TabsTrigger>
        </TabsList>
        
        <TabsContent value="overview">
          <OverviewTab profile={profile} />
        </TabsContent>
        
        <TabsContent value="activity">
          <ActivityTab userId={userId} />
        </TabsContent>
        
        <TabsContent value="analytics">
          <AnalyticsTab userId={userId} />
        </TabsContent>
        
        <TabsContent value="achievements">
          <AchievementsTab userId={userId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
