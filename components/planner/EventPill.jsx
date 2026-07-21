"use client";

import React from 'react';
import { Sparkles } from 'lucide-react';

const typeColors = {
  room: { border: 'border-l-[3px] border-l-[#22C55E]', bg: 'bg-[#22C55E]/10', text: 'text-[#22C55E]' },
  exam: { border: 'border-l-[3px] border-l-[#D9A441]', bg: 'bg-[#D9A441]/10', text: 'text-[#D9A441]' },
  personal: { border: 'border-l-[3px] border-l-[#6B7280]', bg: 'bg-[#6B7280]/10', text: 'text-[#9E9B9A]' },
  ai: { border: 'border-l-[3px] border-l-[#8B5CF6]', bg: 'bg-[#8B5CF6]/10', text: 'text-[#8B5CF6]' }
};

export default function EventPill({ event, onClick }) {
  const colors = typeColors[event.type] || typeColors.personal;
  const isAI = event.type === 'ai';

  const handleClick = (e) => {
    e.stopPropagation();
    onClick?.(e);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick(e);
        }
      }}
      className={`w-full text-left flex items-center justify-between gap-1 px-1.5 py-1 rounded text-[10px] font-medium leading-none select-none transition-colors border border-transparent hover:border-[#2A2D33]/80 ${colors.border} ${colors.bg} ${colors.text} cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]`}
    >
      <div className="flex items-center gap-1 min-w-0 flex-1">
        {isAI && <Sparkles className="w-2.5 h-2.5 shrink-0 text-[#8B5CF6]" />}
        <span className="truncate">{event.title}</span>
      </div>
      <span className="text-[8px] opacity-75 shrink-0 ml-1">
        {event.startTime || '9:00'}
      </span>
    </div>
  );
}
