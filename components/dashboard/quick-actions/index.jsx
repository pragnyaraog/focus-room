import React from 'react';
import { Video, Sparkles, Target, ChevronRight } from 'lucide-react';

export default function QuickActions({ hasError = false, onRetry }) {
  if (hasError) {
    return (
      <div className="flex flex-col items-center justify-center p-6 bg-[#12172A] border border-white/[0.08] rounded-xl text-center">
        <p className="text-sm text-slate-400">Failed to load quick actions.</p>
        <button 
          onClick={onRetry} 
          className="mt-2 text-xs font-semibold text-amber-500 hover:text-amber-400 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  const actions = [
    {
      title: "Join a Study Room",
      description: "Jump into an active session or start a new one",
      icon: Video,
      iconColor: "text-amber-500",
      iconBg: "bg-amber-500/10",
      hoverClass: "hover:border-amber-500/30 hover:shadow-[0_0_15px_rgba(245,166,35,0.05)]",
      action: "/study-rooms"
    },
    {
      title: "Ask AI a Doubt",
      description: "Get grounded answers from your notes",
      icon: Sparkles,
      iconColor: "text-indigo-400",
      iconBg: "bg-indigo-500/10",
      hoverClass: "hover:border-indigo-500/30 hover:shadow-[0_0_15px_rgba(99,102,241,0.05)]",
      action: "/doubt-solver"
    },
    {
      title: "Find a Study Partner",
      description: "Get matched by subject and skill level",
      icon: Target,
      iconColor: "text-pink-400",
      iconBg: "bg-pink-500/10",
      hoverClass: "hover:border-amber-500/30 hover:shadow-[0_0_15px_rgba(245,166,35,0.05)]",
      action: "/ai-matching"
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {actions.map((act, idx) => {
        const IconComponent = act.icon;
        return (
          <a
            key={idx}
            href={act.action}
            className={`group relative flex flex-col justify-between p-6 bg-[#12172A] border border-white/[0.08] hover:bg-[#171D33]/90 rounded-2xl transition-all duration-150 ease-out cursor-pointer hover:-translate-y-0.5 ${act.hoverClass}`}
          >
            <div className="flex items-start justify-between">
              <div className={`flex items-center justify-center w-12 h-12 rounded-xl ${act.iconBg} ${act.iconColor}`}>
                <IconComponent className="w-6 h-6" />
              </div>
              <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-slate-300 group-hover:translate-x-0.5 transition-all duration-150" />
            </div>

            <div className="mt-6">
              <h3 className="text-base font-semibold text-slate-100 group-hover:text-white transition-colors">
                {act.title}
              </h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                {act.description}
              </p>
            </div>
          </a>
        );
      })}
    </div>
  );
}
