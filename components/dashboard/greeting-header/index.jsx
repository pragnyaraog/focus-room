import React from 'react';
import { Flame } from 'lucide-react';

export default function DashboardHeader({ name = "Aarav", streakCount = 12 }) {
  // Hardcoded date as requested for UI consistency/inspiration
  const formattedDate = "Thursday, July 16";

  return (
    <header className="flex flex-row items-center justify-between pb-6 border-b border-slate-800/40">
      <div>
        <h1 className="text-2xl font-semibold text-slate-50 tracking-tight">
          Good evening, {name}
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          {formattedDate}
        </p>
      </div>

      <div className="flex items-center gap-2 px-3 py-1.5 bg-[#12172A] border border-white/[0.08] hover:border-white/10 rounded-full transition-all duration-150 shadow-sm shadow-black/20">
        <Flame className="w-4 h-4 text-emerald-500 fill-emerald-500/10 animate-pulse" />
        <span className="text-xs font-medium text-slate-200">
          {streakCount} day streak
        </span>
      </div>
    </header>
  );
}
