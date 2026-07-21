"use client";

import React from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

const COLOR_MAP = {
  0: 'bg-[#1D1D22] border-[#2A2D33]',
  1: 'bg-[#3D2B26] border-[#3D2B26]',
  2: 'bg-[#5C3B32] border-[#5C3B32]',
  3: 'bg-[#8B5040] border-[#8B5040]',
  4: 'bg-[#B36357] border-[#B36357]',
};

export default function HeatmapCell({ level = 0, dateStr, count = 0 }) {
  const colorClass = COLOR_MAP[level] || COLOR_MAP[0];
  
  return (
    <TooltipProvider>
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>
          <div 
            className={`w-[11px] h-[11px] rounded-sm border ${colorClass} transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#B36357]`} 
            tabIndex={0}
            role="gridcell"
            aria-label={`${count} sessions on ${dateStr}`}
          />
        </TooltipTrigger>
        <TooltipContent side="top">
          {count === 0 ? 'No sessions' : `${count} session${count > 1 ? 's' : ''}`} on {dateStr}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
