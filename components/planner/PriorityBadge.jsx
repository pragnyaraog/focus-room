"use client";

import React from 'react';

const priorityConfigs = {
  high: { label: 'High', color: '#C15B4E', bg: 'bg-[#C15B4E]/10', text: 'text-[#C15B4E]' },
  medium: { label: 'Medium', color: '#D9A441', bg: 'bg-[#D9A441]/10', text: 'text-[#D9A441]' },
  low: { label: 'Low', color: '#6B7280', bg: 'bg-[#6B7280]/10', text: 'text-[#9E9B9A]' }
};

export default function PriorityBadge({ priority }) {
  const config = priorityConfigs[priority?.toLowerCase()] || priorityConfigs.medium;

  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-bold ${config.bg} ${config.text}`}>
      <span className="w-1 h-1 rounded-full shrink-0" style={{ backgroundColor: config.color }} />
      {config.label}
    </span>
  );
}
