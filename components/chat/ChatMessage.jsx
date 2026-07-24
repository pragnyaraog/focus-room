import React from 'react';

const INITIALS_COLORS = {
  AM: 'bg-[#B36357]/20 text-[#D98B7D]',
  PS: 'bg-[#2A3050]/30 text-[#8B9DCC]',
  RD: 'bg-[#1E3040]/30 text-[#6BA8C4]',
  AI: 'bg-[#2D2040]/30 text-[#9B7BC4]',
  default: 'bg-[#2A2D33] text-[#9E9B9A]',
};

function getInitials(name) {
  if (!name) return 'U';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatTime(createdAt, timestamp) {
  if (timestamp) return timestamp;
  if (!createdAt) return '';
  try {
    const d = new Date(createdAt);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch (e) {
    return '';
  }
}

export default function ChatMessage({ message, isOwn = false, showHeader = true }) {
  const sender = message.sender_full_name || message.sender_name || message.sender || message.name || 'User';
  const text = message.content || message.text || '';
  const initials = message.initials || getInitials(sender);
  const timestamp = formatTime(message.created_at, message.timestamp);
  const isMessageOwn = isOwn || message.isOwn || message.is_own;

  const colorClass = INITIALS_COLORS[initials] || INITIALS_COLORS.default;

  return (
    <div className={`flex gap-2.5 group ${isMessageOwn ? '' : ''}`}>
      {/* Avatar column — only shown for first message in group */}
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
        {showHeader && (
          <div className="flex items-baseline gap-2 mb-0.5">
            <span className="text-[11px] font-semibold text-[#9E9B9A]">
              {isMessageOwn ? 'You' : sender}
            </span>
            <span className="text-[9px] text-[#737171] opacity-0 group-hover:opacity-100 transition-opacity duration-100 font-mono">
              {timestamp}
            </span>
          </div>
        )}

        <div
          className={`
            text-xs text-[#FDFDFD] leading-relaxed break-words py-1 px-0
            ${isMessageOwn
              ? 'border-l-2 border-[#B36357]/50 pl-2 bg-[#B36357]/[0.04] rounded-r-sm'
              : ''
            }
          `}
        >
          {!showHeader && (
            <span className="text-[9px] text-[#737171] opacity-0 group-hover:opacity-100 transition-opacity duration-100 font-mono mr-2 float-right">
              {timestamp}
            </span>
          )}
          {text}
        </div>
      </div>
    </div>
  );
}
