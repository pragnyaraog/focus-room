"use client";

import React from 'react';

const typeConfigs = {
  room: { label: 'Study Room', color: '#22C55E', bg: 'bg-[#22C55E]/10', border: 'border-[#22C55E]/20', text: 'text-[#22C55E]' },
  exam: { label: 'Exam/Deadline', color: '#D9A441', bg: 'bg-[#D9A441]/10', border: 'border-[#D9A441]/20', text: 'text-[#D9A441]' },
  personal: { label: 'Personal/Reminder', color: '#6B7280', bg: 'bg-[#6B7280]/10', border: 'border-[#6B7280]/20', text: 'text-[#9E9B9A]' },
  ai: { label: 'AI Suggested', color: '#8B5CF6', bg: 'bg-[#8B5CF6]/10', border: 'border-[#8B5CF6]/20', text: 'text-[#8B5CF6]' }
};

export default function EventTypeBadge({ type }) {
  const config = typeConfigs[type] || typeConfigs.personal;

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-semibold border ${config.bg} ${config.text} ${config.border}`}>
      <span className="w-1 h-1 rounded-full shrink-0" style={{ backgroundColor: config.color }} />
      {config.label}
    </span>
  );
}
