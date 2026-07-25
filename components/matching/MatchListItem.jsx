"use client";

import React from 'react';
import { MessageCircle, Send } from 'lucide-react';
import Avatar from '../common/Avatar';
import MatchScoreBadge from '../cards/MatchScoreBadge';

export default function MatchListItem({ student, isSelected, onSelect, onChat, onInvite, onFollow }) {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(student.id);
    }
  };

  const subjectText = Array.isArray(student.subjects)
    ? student.subjects.join(', ')
    : student.subjects;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(student.id)}
      onKeyDown={handleKeyDown}
      aria-pressed={isSelected}
      className={`w-full text-left rounded-xl border-2 p-4 transition duration-150 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#B36357]/40 ${
        isSelected
          ? 'border-[#B36357] bg-[#1D1D22]'
          : 'border-[#2A2D33] bg-[#1D1D22]/60 hover:border-[#3A3D43] hover:bg-[#1D1D22]'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <Avatar
            name={student.name}
            colorClass={student.avatarColor}
            online={student.online}
            size="md"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="font-bold text-sm text-[#FDFDFD]">
                {student.name}
              </span>
              <MatchScoreBadge value={student.match} />
            </div>
            <p className="text-xs text-[#9E9B9A] mb-1">
              Studies: {subjectText} · Timezone: {student.timezone}
            </p>
            <p className="text-xs text-[#737171] italic truncate max-w-[280px] sm:max-w-md">
              "Matched because {student.reason.replace(/\.$/, '')}."
            </p>
          </div>
        </div>
        <div
          className="flex items-center gap-2 shrink-0 self-end sm:self-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => onChat(student)}
            className="flex items-center gap-1.5 rounded-lg border border-[#2A2D33] hover:border-[#3A3D43] px-3 py-2 text-xs font-semibold text-[#FDFDFD] bg-transparent transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] relative"
          >
            <MessageCircle className="h-3.5 w-3.5 text-[#9E9B9A]" />
            Chat
            {student.msgCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#B36357] text-white shrink-0">
                {student.msgCount}
              </span>
            )}
          </button>
          <button
            onClick={() => onInvite(student)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] ${
              student.status === 'invited'
                ? 'bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#22C55E]'
                : 'bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12]'
            }`}
          >
            <Send className={`h-3.5 w-3.5 ${student.status === 'invited' ? 'text-[#22C55E]' : 'text-[#0D0F12]'}`} />
            {student.status === 'invited' ? 'Invited' : 'Invite'}
          </button>
        </div>
      </div>
    </div>
  );
}
