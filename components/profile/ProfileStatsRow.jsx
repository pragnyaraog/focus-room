"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { Flame, Clock, Users, UserCheck, TrendingUp, UserPlus } from 'lucide-react';
import { getDashboardStats } from '@/app/actions/analytics';
import { getFocusScore } from '@/app/actions/profile-analytics';
import FollowModal from './FollowModal';

export default function ProfileStatsRow({
  userId = null,
  isLoading: initialLoading = false,
}) {
  const [loading, setLoading] = useState(true);
  const [statsData, setStatsData] = useState({
    streak: 0,
    totalStudyHours: '0.0',
    totalSessions: 0,
  });
  const [focusScore, setFocusScore] = useState(null);

  // Social follow state
  const [followStats, setFollowStats] = useState({
    followingCount: 0,
    followersCount: 0,
  });

  // Modal State
  const [activeModal, setActiveModal] = useState(null); // null | 'following' | 'followers'

  useEffect(() => {
    async function loadStats() {
      try {
        if (userId) {
          // Consume REST API stats endpoint
          const res = await fetch(`/api/users/${userId}/stats`);
          if (res.ok) {
            const apiStats = await res.json();
            setFollowStats({
              followingCount: apiStats.followingCount || 0,
              followersCount: apiStats.followersCount || 0,
            });
            setStatsData({
              streak: apiStats.currentStreak || 0,
              totalStudyHours: String(apiStats.totalHours || '0.0'),
              totalSessions: apiStats.sessions || 0,
            });
            setFocusScore(apiStats.avgFocusScore ?? null);
            setLoading(false);
            return;
          }
        }

        // Fallback to server action
        const [{ data }, focusRes] = await Promise.all([
          getDashboardStats(),
          getFocusScore(),
        ]);

        if (data) {
          setStatsData(data);
        }
        if (focusRes?.data !== undefined) {
          setFocusScore(focusRes.data);
        }
      } catch (e) {
        console.error('Failed to load profile stats:', e);
      } finally {
        setLoading(false);
      }
    }

    loadStats();
  }, [userId]);

  // Handle optimistic count adjustments from modal follow/unfollow actions
  const handleCountChange = useCallback((changedUserId, isNowFollowing) => {
    setFollowStats((prev) => {
      if (activeModal === 'following') {
        const newFollowing = isNowFollowing
          ? prev.followingCount + 1
          : Math.max(0, prev.followingCount - 1);
        return { ...prev, followingCount: newFollowing };
      }
      return prev;
    });
  }, [activeModal]);

  const stats = [
    {
      label: 'Following',
      value: String(followStats.followingCount),
      sub: 'users',
      icon: UserCheck,
      iconColor: 'text-[#B36357]',
      isClickable: true,
      onClick: () => setActiveModal('following'),
    },
    {
      label: 'Followers',
      value: String(followStats.followersCount),
      sub: 'users',
      icon: UserPlus,
      iconColor: 'text-[#6366F1]',
      isClickable: true,
      onClick: () => setActiveModal('followers'),
    },
    {
      label: 'Current Streak',
      value: String(statsData.streak),
      sub: 'days',
      icon: Flame,
      iconColor: 'text-[#D9A441]',
      isClickable: false,
    },
    {
      label: 'Total Hours',
      value: String(statsData.totalStudyHours),
      sub: 'hrs studied',
      icon: Clock,
      iconColor: 'text-[#9E9B9A]',
      isClickable: false,
    },
    {
      label: 'Sessions',
      value: String(statsData.totalSessions),
      sub: 'completed',
      icon: Users,
      iconColor: 'text-[#9E9B9A]',
      isClickable: false,
    },
    {
      label: 'Avg Focus Score',
      value: focusScore !== null ? `${focusScore}%` : '—',
      sub: 'overall',
      icon: TrendingUp,
      iconColor: 'text-[#22C55E]',
      isClickable: false,
    },
  ];

  const isLoading = initialLoading || loading;

  if (isLoading) {
    return (
      <div className="flex flex-wrap md:flex-nowrap items-center py-6 border-b border-[#2A2D33] gap-y-4">
        {stats.map((_, i) => (
          <React.Fragment key={`skel-${i}`}>
            <div className="flex-1 min-w-[33.33%] sm:min-w-[25%] md:min-w-0 flex flex-col items-center md:items-start py-2 md:py-0 px-3 sm:px-4">
              <div className="w-20 sm:w-24 h-3.5 bg-[#1D1D22] rounded animate-pulse mb-3" />
              <div className="w-12 sm:w-16 h-7 bg-[#1D1D22] rounded animate-pulse mb-1" />
              <div className="w-10 sm:w-12 h-3 bg-[#1D1D22] rounded animate-pulse" />
            </div>
            {i < stats.length - 1 && (
              <div className="hidden md:block w-px h-12 bg-[#2A2D33] shrink-0" />
            )}
          </React.Fragment>
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap md:flex-nowrap items-center py-6 border-b border-[#2A2D33] gap-y-4">
        {stats.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <React.Fragment key={stat.label}>
              <div
                onClick={stat.isClickable ? stat.onClick : undefined}
                className={`flex-1 min-w-[33.33%] sm:min-w-[25%] md:min-w-0 flex flex-col items-center md:items-start py-2 md:py-0 px-3 sm:px-4 group transition-all duration-150 rounded-xl ${
                  stat.isClickable
                    ? 'cursor-pointer hover:bg-[#1D1D22]/60 hover:scale-[1.02] active:scale-[0.98]'
                    : ''
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2">
                  <Icon
                    className={`w-3.5 h-3.5 ${stat.iconColor} ${
                      stat.isClickable
                        ? 'group-hover:scale-110 group-hover:text-[#B36357] transition-transform'
                        : ''
                    }`}
                  />
                  <span
                    className={`text-[10px] font-bold uppercase tracking-widest transition-colors ${
                      stat.isClickable
                        ? 'text-[#9E9B9A] group-hover:text-[#FDFDFD] group-hover:underline underline-offset-4 decoration-[#B36357]/60'
                        : 'text-[#737171] group-hover:text-[#9E9B9A]'
                    }`}
                  >
                    {stat.label}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`text-xl sm:text-2xl font-bold transition-colors ${
                      stat.isClickable
                        ? 'text-[#FDFDFD] group-hover:text-[#B36357]'
                        : 'text-[#FDFDFD]'
                    }`}
                  >
                    {stat.value}
                  </span>
                  <span className="text-xs font-semibold text-[#9E9B9A]">
                    {stat.sub}
                  </span>
                </div>
              </div>

              {i < stats.length - 1 && (
                <div className="hidden md:block w-px h-12 bg-[#2A2D33] shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Follow Modal Dialog */}
      {activeModal && (
        <FollowModal
          isOpen={Boolean(activeModal)}
          onClose={() => setActiveModal(null)}
          mode={activeModal}
          targetUserId={userId}
          onCountChange={handleCountChange}
        />
      )}
    </>
  );
}
