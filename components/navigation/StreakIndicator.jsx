"use client";

import React from 'react';
import { Flame } from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';

export default function StreakIndicator({ streakCount = 12 }) {
  const isActive = streakCount > 0;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className="hidden sm:flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#1D1D22] border border-[#2A2D33] cursor-default select-none shrink-0"
            aria-label={`${streakCount} day streak`}
          >
            <Flame
              className="w-3.5 h-3.5 shrink-0 transition-colors duration-150"
              style={{ color: isActive ? '#D9A441' : '#737171' }}
              strokeWidth={2.2}
            />
            <span className="text-xs font-bold text-[#FDFDFD] leading-none tabular-nums">
              {streakCount}
            </span>
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {isActive
            ? `${streakCount} day streak — keep it going!`
            : 'No active streak — start studying to build one!'}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
