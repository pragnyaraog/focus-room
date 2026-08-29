"use client";

import React, { useState, useEffect } from 'react';
import { Flame, Clock, Users, TrendingUp } from 'lucide-react';
import { getDashboardStats } from '@/app/actions/analytics';
import { getFocusScore } from '@/app/actions/profile-analytics';

export default function ProfileStatsRow({ isLoading: initialLoading = false }) {
  const [loading, setLoading] = useState(true);
  const [statsData, setStatsData] = useState({
    streak: 0,
    totalStudyHours: '0.0',
    totalSessions: 0
  });
  const [focusScore, setFocusScore] = useState(null);

  useEffect(() => {
    async function loadStats() {
      try {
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
  }, []);

  const stats = [
    { label: 'Current Streak', value: String(statsData.streak), sub: 'days', icon: Flame, iconColor: 'text-[#D9A441]' },
    { label: 'Total Hours', value: String(statsData.totalStudyHours), sub: 'hrs studied', icon: Clock, iconColor: 'text-[#9E9B9A]' },
    { label: 'Sessions', value: String(statsData.totalSessions), sub: 'completed', icon: Users, iconColor: 'text-[#9E9B9A]' },
    { label: 'Avg Focus Score', value: focusScore !== null ? `${focusScore}%` : '—', sub: 'overall', icon: TrendingUp, iconColor: 'text-[#22C55E]' },
  ];

  const isLoading = initialLoading || loading;

  if (isLoading) {
    return (
      <div className="flex flex-wrap sm:flex-nowrap items-center py-6 border-b border-[#2A2D33]">
        {stats.map((_, i) => (
          <React.Fragment key={`skel-${i}`}>
            <div className="flex-1 min-w-[50%] sm:min-w-0 flex flex-col items-center sm:items-start py-4 sm:py-0 px-4">
              <div className="w-24 h-4 bg-[#1D1D22] rounded animate-pulse mb-3" />
              <div className="w-16 h-8 bg-[#1D1D22] rounded animate-pulse mb-1" />
              <div className="w-12 h-3 bg-[#1D1D22] rounded animate-pulse" />
            </div>
            {i < stats.length - 1 && (
              <div className="hidden sm:block w-px h-12 bg-[#2A2D33] shrink-0" />
            )}
          </React.Fragment>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center py-6 border-b border-[#2A2D33]">
      {stats.map((stat, i) => {
        const Icon = stat.icon;
        return (
          <React.Fragment key={stat.label}>
            <div className="flex-1 min-w-[50%] sm:min-w-0 flex flex-col items-center sm:items-start py-4 sm:py-0 px-4 group">
              <div className="flex items-center gap-1.5 mb-2">
                <Icon className={`w-3.5 h-3.5 ${stat.iconColor}`} />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#737171] group-hover:text-[#9E9B9A] transition-colors">
                  {stat.label}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-[#FDFDFD]">{stat.value}</span>
                <span className="text-xs font-semibold text-[#9E9B9A]">{stat.sub}</span>
              </div>
            </div>
            {i < stats.length - 1 && (
              <div className="hidden sm:block w-px h-12 bg-[#2A2D33] shrink-0" />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
