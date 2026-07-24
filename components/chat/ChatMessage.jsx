import React from 'react';

const INITIALS_COLORS = {
  AM: 'bg-[#B36357]/20 text-[#D98B7D]',
  PS: 'bg-[#2A3050]/30 text-[#8B9DCC]',
  RD: 'bg-[#1E3040]/30 text-[#6BA8C4]',
  AI: 'bg-[#2D2040]/30 text-[#9B7BC4]',
  default: 'bg-[#2A2D33] text-[#9E9B9A]',
};

export default function ChatMessage({ message, isOwn = false, showHeader = true }) {
  const { sender, initials, text, timestamp } = message;
  const colorClass = INITIALS_COLORS[initials] || INITIALS_COLORS.default;

  return (
    <div className="flex gap-2.5 group w-full">
      {/* Avatar column */}
      <div className="shrink-0 w-6 pt-0.5">
        {showHeader ? (
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold ${colorClass}`}>
            {initials}
          </div>
        ) : (
          <div className="w-6" />
        )}
      </div>

      {/* Message content */}
      <div className="flex-1 min-w-0">
        {showHeader ? (
          <div className="flex items-baseline justify-between gap-2 mb-0.5">
            <span className="text-[11px] font-semibold text-[#9E9B9A] truncate">
              {isOwn ? 'You' : sender}
            </span>
            <span className="text-[9px] text-[#737171] opacity-0 group-hover:opacity-100 transition-opacity duration-100 font-mono shrink-0">
              {timestamp}
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-end h-0">
            <span className="text-[9px] text-[#737171] opacity-0 group-hover:opacity-100 transition-opacity duration-100 font-mono -mt-3 shrink-0">
              {timestamp}
            </span>
          </div>
        )}

        <div
          className={`
            text-xs text-[#FDFDFD] leading-relaxed whitespace-pre-wrap break-words py-1 px-0 max-w-full
            ${isOwn
              ? 'border-l-2 border-[#B36357]/50 pl-2 bg-[#B36357]/[0.04] rounded-r-sm'
              : ''
            }
          `}
        >
          {text}
        </div>
      </div>
    </div>
  );
}
