import React from 'react';

export default function MatchScoreBadge({ value, size = 'sm', label, variant = 'default' }) {
  const sizeClasses =
    size === 'lg'
      ? 'px-3 py-1.5 text-xs font-semibold gap-1.5'
      : 'px-2.5 py-1 text-[11px] font-semibold gap-1';

  const colorClasses =
    variant === 'ai'
      ? 'bg-[#8B5CF6]/15 text-[#8B5CF6]'
      : 'bg-[#D98B7D]/15 text-[#D98B7D]';

  const displayText = label || `${value}% Match`;

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium transition duration-150 ${colorClasses} ${sizeClasses}`}
    >
      {displayText}
    </span>
  );
}
