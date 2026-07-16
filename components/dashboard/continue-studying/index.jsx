import React from 'react';
import { BookOpen, AlertTriangle } from 'lucide-react';

const mockSubjects = [
  {
    id: 1,
    name: "Rotational Mechanics",
    percentage: 75,
    lastStudied: "Last studied 2 hours ago",
    color: "bg-amber-500"
  },
  {
    id: 2,
    name: "Organic Chemistry",
    percentage: 40,
    lastStudied: "Last studied 5 hours ago",
    color: "bg-emerald-500"
  },
  {
    id: 3,
    name: "Linear Algebra",
    percentage: 90,
    lastStudied: "Last studied Yesterday",
    color: "bg-indigo-500"
  },
  {
    id: 4,
    name: "Thermodynamics",
    percentage: 15,
    lastStudied: "Last studied 3 days ago",
    color: "bg-pink-500"
  },
  {
    id: 5,
    name: "Data Structures",
    percentage: 60,
    lastStudied: "Last studied 4 days ago",
    color: "bg-cyan-500"
  }
];

export default function ContinueStudying({ hasError = false, onRetry }) {
  if (hasError) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-100">Continue Studying</h3>
        </div>
        <div className="flex flex-col items-center justify-center p-8 bg-[#12172A] border border-white/[0.08] rounded-2xl text-center">
          <AlertTriangle className="w-5 h-5 text-amber-500 mb-2" />
          <p className="text-sm text-slate-400">Couldn't load your study progress</p>
          <button 
            onClick={onRetry} 
            className="mt-2 text-xs font-semibold text-amber-500 hover:underline"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-100 tracking-tight flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-500" />
          Continue Studying
        </h3>
        <a href="/notes" className="text-xs font-medium text-slate-400 hover:text-amber-500 transition-colors">
          View all
        </a>
      </div>

      <div 
        className="flex flex-row gap-4 overflow-x-auto snap-x snap-mandatory pb-2 scrollbar-none"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none'
        }}
      >
        {mockSubjects.map((sub) => (
          <div
            key={sub.id}
            className="flex-shrink-0 w-[220px] snap-start p-4 bg-[#12172A] border border-white/[0.08] hover:border-white/20 hover:bg-[#171D33]/90 rounded-2xl transition-all duration-150 group"
          >
            <div className="flex items-center gap-2 mb-3">
              <span className={`w-2 h-2 rounded-full ${sub.color}`} />
              <h4 className="text-sm font-medium text-slate-200 group-hover:text-white truncate transition-colors">
                {sub.name}
              </h4>
            </div>

            <div className="space-y-1.5 mb-3">
              <div className="flex justify-between items-center text-[10px] font-semibold text-slate-400">
                <span>Progress</span>
                <span className="text-amber-500">{sub.percentage}%</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-1 overflow-hidden">
                <div 
                  className="bg-amber-500 h-1 rounded-full transition-all duration-300"
                  style={{ width: `${sub.percentage}%` }}
                />
              </div>
            </div>

            <span className="text-[10px] text-slate-400 block font-normal">
              {sub.lastStudied}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
