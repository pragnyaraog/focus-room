import React from 'react';
import { BarChart2, Flame, ArrowUpRight, AlertTriangle } from 'lucide-react';

const mockWeeklyHours = [
  { day: "M", hours: 2 },
  { day: "T", hours: 4 },
  { day: "W", hours: 1.5 },
  { day: "T", hours: 3 },
  { day: "F", hours: 2.5 },
  { day: "S", hours: 5 },
  { day: "S", hours: 0 }
];

export default function WeeklySnapshot({ hasError = false, onRetry }) {
  if (hasError) {
    return (
      <div className="p-5 bg-[#12172A] border border-white/[0.08] rounded-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-200">This Week</h3>
        </div>
        <div className="flex flex-col items-center justify-center p-4 text-center">
          <AlertTriangle className="w-4 h-4 text-amber-500 mb-1" />
          <p className="text-xs text-slate-400">Error loading weekly data</p>
          <button onClick={onRetry} className="mt-1 text-[11px] text-amber-500 hover:underline">
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Find max hours to scale bars nicely
  const maxHours = Math.max(...mockWeeklyHours.map(d => d.hours), 1);

  return (
    <div className="p-5 bg-[#12172A] border border-white/[0.08] rounded-2xl flex flex-col justify-between h-full hover:border-white/10 transition-all duration-150">
      <div>
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.04]">
          <span className="text-xs font-semibold text-slate-400 tracking-wider uppercase">
            This Week
          </span>
          <a href="/analytics" className="text-xs font-medium text-slate-500 hover:text-amber-500 flex items-center gap-0.5 transition-colors">
            View full analytics
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Sparkline Bar Chart */}
        <div className="flex justify-between items-end h-24 pt-6 px-2">
          {mockWeeklyHours.map((d, idx) => {
            const pct = (d.hours / maxHours) * 100;
            return (
              <div key={idx} className="flex flex-col items-center gap-2 group w-full">
                {/* Tooltip on hover */}
                <div className="absolute -translate-y-8 bg-slate-900 border border-slate-700/60 text-[9px] text-slate-200 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none">
                  {d.hours}h
                </div>
                {/* Bar */}
                <div className="w-2.5 bg-slate-800 rounded-full h-16 flex items-end overflow-hidden">
                  <div 
                    className="bg-amber-500 rounded-full w-full transition-all duration-300"
                    style={{ height: `${pct || 4}%` }} // small default height if 0 hours
                  />
                </div>
                <span className="text-[10px] font-medium text-slate-500">
                  {d.day}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Metric Panel */}
      <div className="grid grid-cols-2 gap-4 mt-6 pt-4 border-t border-white/[0.04]">
        <div>
          <span className="text-xl font-bold text-slate-50">14.5 hrs</span>
          <p className="text-[10px] text-slate-500 mt-0.5">Study duration</p>
        </div>
        <div className="flex items-start gap-1.5">
          <Flame className="w-5 h-5 text-amber-500 fill-amber-500/10 mt-0.5 flex-shrink-0" />
          <div>
            <span className="text-xl font-bold text-slate-50">12 days</span>
            <p className="text-[10px] text-slate-500 mt-0.5">Active streak</p>
          </div>
        </div>
      </div>
    </div>
  );
}
