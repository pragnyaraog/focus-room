"use client";

import React, { useState, useEffect } from 'react';
import { Flame, Clock, Users, Moon, Sun, Award, Star, Trophy, BookOpen, Zap, Target } from 'lucide-react';
import AchievementBadge from './AchievementBadge';
import { getAchievements } from '@/app/actions/profile-analytics';

/**
 * Maps the `icon` string stored in the achievements table to a Lucide icon component.
 * The icon field should match one of these keys (case-insensitive).
 * Falls back to Award if the icon code is unrecognized.
 */
const ICON_MAP = {
  flame: Flame,
  fire: Flame,
  streak: Flame,
  clock: Clock,
  time: Clock,
  hours: Clock,
  users: Users,
  partner: Users,
  partners: Users,
  moon: Moon,
  night: Moon,
  sun: Sun,
  early: Sun,
  morning: Sun,
  award: Award,
  century: Award,
  club: Award,
  star: Star,
  trophy: Trophy,
  book: BookOpen,
  zap: Zap,
  target: Target,
};

function resolveIcon(iconCode) {
  if (!iconCode) return Award;
  const key = iconCode.toLowerCase().trim();
  // Try exact match first
  if (ICON_MAP[key]) return ICON_MAP[key];
  // Try partial match
  for (const [mapKey, component] of Object.entries(ICON_MAP)) {
    if (key.includes(mapKey) || mapKey.includes(key)) return component;
  }
  return Award;
}

export default function AchievementsTab() {
  const [loading, setLoading] = useState(true);
  const [achievements, setAchievements] = useState([]);

  useEffect(() => {
    async function fetchAchievements() {
      try {
        const { data } = await getAchievements();
        if (data) {
          setAchievements(data);
        }
      } catch (e) {
        console.error('[AchievementsTab] fetch error:', e);
      } finally {
        setLoading(false);
      }
    }
    fetchAchievements();
  }, []);

  return (
    <div className="space-y-6">
      <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171]">Badges</h3>
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-[#1D1D22] border border-[#2A2D33] animate-pulse" />
          ))}
        </div>
      ) : achievements.length === 0 ? (
        <div className="p-6 rounded-xl border border-[#2A2D33] bg-[#1D1D22] text-center">
          <p className="text-sm text-[#737171]">No achievements found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {achievements.map((achievement) => (
            <AchievementBadge
              key={achievement.id}
              icon={resolveIcon(achievement.icon)}
              title={achievement.title}
              isLocked={achievement.isLocked}
            />
          ))}
        </div>
      )}
    </div>
  );
}
