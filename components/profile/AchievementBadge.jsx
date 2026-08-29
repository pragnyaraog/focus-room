"use client";

import React from 'react';
import { Lock } from 'lucide-react';

export default function AchievementBadge({ icon: Icon, title, isLocked = false }) {
  return (
    <div className={`relative flex flex-col items-center justify-center p-4 rounded-xl border border-[#2A2D33] bg-[#1D1D22] text-center gap-3 transition-opacity ${isLocked ? 'opacity-40' : 'opacity-100'}`}>
      <div className={`w-12 h-12 flex items-center justify-center rounded-full ${isLocked ? 'bg-[#0D0F12]' : 'bg-[#B36357]/10'}`}>
        <Icon className={`w-6 h-6 ${isLocked ? 'text-[#737171]' : 'text-[#B36357]'}`} />
      </div>
      <span className={`text-[11px] font-bold leading-tight ${isLocked ? 'text-[#737171]' : 'text-[#FDFDFD]'}`}>
        {title}
      </span>
      
      {isLocked && (
        <div className="absolute top-2 right-2">
          <Lock className="w-3 h-3 text-[#737171]" />
        </div>
      )}
    </div>
  );
}
