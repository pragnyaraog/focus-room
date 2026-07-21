"use client";

import React from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function PlannerToolbar({
  currentDate,
  onNavigate,
  onToday,
  viewMode,
  onViewModeChange,
  onNewEvent
}) {
  const label = currentDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#2A2D33]/40">
      {/* Left Navigation Actions */}
      <div className="flex items-center gap-3">
        <h2 className="text-lg font-bold text-[#FDFDFD] min-w-[140px]">
          {label}
        </h2>
        <div className="flex items-center bg-[#1D1D22] border border-[#2A2D33] rounded-lg p-0.5 shrink-0">
          <button
            onClick={() => onNavigate('prev')}
            className="p-1 rounded-md text-[#737171] hover:text-[#FDFDFD] hover:bg-white/[0.04] transition-colors outline-none"
            aria-label="Previous Period"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={onToday}
            className="text-[10px] font-bold text-[#9E9B9A] hover:text-[#FDFDFD] px-2 py-1 rounded transition-colors outline-none"
          >
            Today
          </button>
          <button
            onClick={() => onNavigate('next')}
            className="p-1 rounded-md text-[#737171] hover:text-[#FDFDFD] hover:bg-white/[0.04] transition-colors outline-none"
            aria-label="Next Period"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Toggles and CTA */}
      <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
        {/* Month/Week Switch */}
        <div className="flex items-center bg-[#1D1D22] border border-[#2A2D33] rounded-lg p-0.5 shrink-0">
          <button
            onClick={() => onViewModeChange('month')}
            className={`px-3 py-1.5 rounded-md text-[10px] font-bold transition-colors outline-none ${
              viewMode === 'month'
                ? 'bg-[#B36357] text-[#0D0F12]'
                : 'text-[#737171] hover:text-[#FDFDFD]'
            }`}
          >
            Month
          </button>
          <button
            onClick={() => onViewModeChange('week')}
            className={`px-3 py-1.5 rounded-md text-[10px] font-bold transition-colors outline-none ${
              viewMode === 'week'
                ? 'bg-[#B36357] text-[#0D0F12]'
                : 'text-[#737171] hover:text-[#FDFDFD]'
            }`}
          >
            Week
          </button>
        </div>

        {/* Create Event CTA */}
        <Button
          onClick={onNewEvent}
          className="bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] font-semibold text-xs h-9 px-4 rounded-lg flex items-center gap-1.5 border-0 shadow-sm transition-all duration-150 active:scale-[0.98] shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          New Event
        </Button>
      </div>
    </div>
  );
}
