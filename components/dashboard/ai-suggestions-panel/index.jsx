import React from 'react';
import { Sparkles, AlertTriangle } from 'lucide-react';

const mockSuggestions = [
  {
    id: 1,
    suggestion: "Based on your recent sessions, you might want to review Thermodynamics before Friday's group session.",
    source: "Thermodynamics Quiz on July 14",
    linkText: "Review notes",
    href: "/notes/thermodynamics"
  },
  {
    id: 2,
    suggestion: "Your focus drops after 45 minutes. Try setting a 25-minute Pomodoro timer for your next session.",
    source: "Focus Analytics",
    linkText: "Configure timer",
    href: "/settings/appearance"
  },
  {
    id: 3,
    suggestion: "Amit has scheduled a study room for Rotational Mechanics. You share 80% subject alignment.",
    source: "Smart Match Engine",
    linkText: "View room details",
    href: "/study-rooms/new"
  }
];

export default function AiSuggestionsPanel({ hasError = false, isEmpty = false, onRetry }) {
  if (hasError) {
    return (
      <div className="p-5 bg-[#12172A] border-l-4 border-indigo-500 border border-white/[0.08] rounded-2xl">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-slate-100">AI Suggestions</h3>
        </div>
        <div className="flex flex-col items-center justify-center p-4 text-center">
          <AlertTriangle className="w-5 h-5 text-indigo-400 mb-2" />
          <p className="text-xs text-slate-400">Unable to generate suggestions</p>
          <button 
            onClick={onRetry} 
            className="mt-2 text-xs font-semibold text-indigo-400 hover:underline"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 bg-gradient-to-br from-[#12172A] to-[#16132D]/40 border-l-4 border-indigo-500/80 border-t border-r border-b border-white/[0.08] rounded-2xl hover:border-white/10 transition-all duration-150 shadow-md shadow-indigo-950/5">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-white/[0.04]">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-400 fill-indigo-400/10 animate-pulse" />
          <h3 className="text-sm font-semibold text-slate-100 tracking-tight">
            AI Suggestions
          </h3>
        </div>
        <span className="text-[10px] font-semibold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
          Grounded
        </span>
      </div>

      {/* Content */}
      {isEmpty ? (
        <div className="py-8 text-center">
          <p className="text-xs text-slate-500 leading-relaxed max-w-[220px] mx-auto">
            Your AI suggestions will appear here once you've completed a few study sessions.
          </p>
        </div>
      ) : (
        <div className="space-y-5 mt-4">
          {mockSuggestions.map((item) => (
            <div key={item.id} className="space-y-1.5 group">
              <p className="text-xs text-slate-300 leading-relaxed font-normal">
                {item.suggestion}
              </p>
              
              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <span>Ref: {item.source}</span>
                <a 
                  href={item.href} 
                  className="text-indigo-400 hover:text-indigo-300 font-semibold inline-flex items-center gap-0.5 hover:underline"
                >
                  {item.linkText} →
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
