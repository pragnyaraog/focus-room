"use client";

import React from 'react';
import { Flame, Clock, Users, Moon, Sun, Award } from 'lucide-react';
import AchievementBadge from './AchievementBadge';

const ACHIEVEMENTS = [
  { id: 1, title: '7-Day Streak', icon: Flame, isLocked: false },
  { id: 2, title: '50 Hours Studied', icon: Clock, isLocked: false },
  { id: 3, title: 'First Study Partner', icon: Users, isLocked: false },
  { id: 4, title: 'Night Owl', icon: Moon, isLocked: false },
  { id: 5, title: 'Early Bird', icon: Sun, isLocked: true },
  { id: 6, title: 'Century Club — 100hrs', icon: Award, isLocked: true },
  { id: 7, title: '30-Day Streak', icon: Flame, isLocked: true },
];

export default function AchievementsTab() {
  return (
    <div className="space-y-6">
      <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#737171]">Badges</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {ACHIEVEMENTS.map(achievement => (
          <AchievementBadge 
            key={achievement.id}
            icon={achievement.icon}
            title={achievement.title}
            isLocked={achievement.isLocked}
          />
        ))}
      </div>
    </div>
  );
}
