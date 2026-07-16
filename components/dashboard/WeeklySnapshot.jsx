import React from 'react';
import { Flame, ArrowRight, AlertTriangle } from 'lucide-react';
import SkeletonLoader from '../common/SkeletonLoader';

const mockWeeklyHours = [
  { day: "M", hours: 2.0 },
  { day: "T", hours: 4.0 },
  { day: "W", hours: 1.5 },
  { day: "T", hours: 3.0 },
  { day: "F", hours: 2.5 },
  { day: "S", hours: 5.0 },
  { day: "S", hours: 0.0 }
];

export default function WeeklySnapshot({ isLoading = false, hasError = false, onRetry }) {
  if (isLoading) {
    return (
      <div className="p-6 bg-[#1D1D22] border border-[#2A2D33] rounded-[13px] h-full flex flex-col justify-between">
        <div>
          <div className="flex justify-between items-center mb-6">
            <SkeletonLoader variant="text" className="w-20 h-4" />
            <SkeletonLoader variant="text" className="w-28 h-4" />
          </div>
          <div className="flex justify-between items-end h-24 pt-6 px-1">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="flex flex-col items-center gap-2 w-full">
                <SkeletonLoader variant="text" className="w-2.5 h-16 rounded-full" />
                <SkeletonLoader variant="text" className="w-4 h-3" />
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 mt-6 pt-4 border-t border-[#2A2D33]/40">
          <div className="space-y-2">
            <SkeletonLoader variant="text" className="w-16 h-5" />
            <SkeletonLoader variant="text" className="w-12 h-3" />
          </div>
          <div className="space-y-2">
            <SkeletonLoader variant="text" className="w-16 h-5" />
            <SkeletonLoader variant="text" className="w-12 h-3" />
          </div>
        </div>
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="p-6 bg-[#1D1D22] border border-[#2A2D33] rounded-[13px] h-full flex flex-col justify-between">
        <div className="flex items-center justify-between pb-3 border-b border-[#2A2D33]/40">
          <span className="text-xs font-semibold text-[#9E9B9A] uppercase tracking-wider">This Week</span>
        </div>
        <div className="flex flex-col items-center justify-center p-8 text-center my-auto">
          <AlertTriangle className="w-6 h-6 text-[#737171] mb-2" />
          <p className="text-xs text-[#9E9B9A] mb-2">Couldn't load weekly snapshot</p>
          <button 
            onClick={onRetry} 
            className="text-xs font-semibold text-[#B36357] hover:text-[#C96C5E] transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const maxHours = Math.max(...mockWeeklyHours.map(d => d.hours), 1);

  return (
    <div className="p-6 bg-[#1D1D22] border border-[#2A2D33] rounded-[13px] flex flex-col justify-between h-full hover:border-[#383b42] hover:bg-[#25252b] transition-all duration-150">
      <div>
        <div className="flex items-center justify-between pb-3 border-b border-[#2A2D33]/40">
          <span className="text-xs font-semibold text-[#9E9B9A] tracking-wider uppercase">
            This Week
          </span>
          <a 
            href="/analytics" 
            className="text-xs font-medium text-[#737171] hover:text-[#B36357] flex items-center gap-0.5 transition-colors"
            onClick={(e) => e.preventDefault()}
          >
            View full analytics
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Sparkline Bar Chart */}
        <div className="flex justify-between items-end h-24 pt-6 px-1">
          {mockWeeklyHours.map((d, idx) => {
            const pct = (d.hours / maxHours) * 100;
            return (
              <div key={idx} className="flex flex-col items-center gap-2 group w-full relative">
                {/* Tooltip on hover */}
                <div className="absolute -top-7 bg-[#1D1D22] border border-[#2A2D33] text-[9px] text-[#FDFDFD] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none z-20 shadow-md">
                  {d.hours}h
                </div>
                {/* Bar */}
                <div className="w-2.5 bg-[#2A2D33]/40 rounded-full h-16 flex items-end overflow-hidden">
                  <div 
                    className="bg-[#B36357] rounded-full w-full transition-all duration-300 group-hover:bg-[#C96C5E]"
                    style={{ height: `${pct || 4}%` }}
                  />
                </div>
                <span className="text-[10px] font-medium text-[#737171]">
                  {d.day}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Metric Panel */}
      <div className="grid grid-cols-2 gap-4 mt-6 pt-4 border-t border-[#2A2D33]/40">
        <div>
          <span className="text-lg font-bold text-[#FDFDFD]">14.5 hrs</span>
          <p className="text-[10px] text-[#9E9B9A] mt-0.5">this week</p>
        </div>
        <div className="flex items-start gap-1.5">
          <Flame className="w-4 h-4 text-[#22C55E] fill-[#22C55E]/10 mt-1 flex-shrink-0" />
          <div>
            <span className="text-lg font-bold text-[#FDFDFD]">12 days</span>
            <p className="text-[10px] text-[#9E9B9A] mt-0.5">day streak</p>
          </div>
        </div>
      </div>
    </div>
  );
}
