'use client';

import React from 'react';
import { Flame, TrendingUp, Target } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import useProfileTimezone from '@/hooks/use-profile-timezone';
import { friendlyDate, getGreeting } from '@/lib/timezone';

export default function DashboardHeader() {
  const { profile } = useAuth();

  const firstName =
  profile?.full_name?.split(' ')[0] ||
  profile?.username ||
  "User";
  const streak = profile?.streak || 0;

  const ianaTz = useProfileTimezone();
  const date = friendlyDate(ianaTz);
  const greeting = getGreeting(ianaTz);

  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
      {/* Left — greeting */}
      <div>
        <p className="text-xs font-medium text-[#94A3B8] mb-1.5">{date}</p>
        <h1
          className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#F8FAFC] leading-tight"
          style={{ fontFamily: "'Space Grotesk', sans-serif" }}
        >
          {greeting}, {firstName}
        </h1>
        <p className="mt-2 text-sm text-[#94A3B8]">
          You have <span className="text-[#F8FAFC] font-medium">2 upcoming sessions</span> and{' '}
          <span className="text-[#F8FAFC] font-medium">3 weak topics</span> to review.
        </p>
      </div>

      {/* Right — streak + score */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/[0.08] bg-[#181F32] text-[#F8FAFC] text-xs font-medium">
          <Flame className="w-3.5 h-3.5 text-[#10B981]" />
          <span className="font-semibold text-[#F8FAFC]">{streak}</span>
          <span className="text-[#94A3B8]">day streak</span>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/[0.08] bg-[#181F32] text-[#F8FAFC] text-xs font-medium">
          <Target className="w-3.5 h-3.5 text-[#D98372]" />
          <span className="font-semibold text-[#F8FAFC]">87</span>
          <span className="text-[#94A3B8]">focus score</span>
        </div>
      </div>
    </div>
  );
}
