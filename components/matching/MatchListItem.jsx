"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle, Send } from 'lucide-react';
import Avatar from '../common/Avatar';
import MatchScoreBadge from '../cards/MatchScoreBadge';

export default function MatchListItem({ student, isSelected, onSelect, onChat, onInvite }) {
  const router = useRouter();

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(student.id);
    }
  };

  const handleProfileNavigation = (e) => {
    e.stopPropagation();
    if (student?.user_id) {
      router.push(`/profile/${student.user_id}`);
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
          {/* Avatar — Click opens user profile */}
          <div
            onClick={handleProfileNavigation}
            title="View user profile"
            className="cursor-pointer hover:scale-105 transition-transform shrink-0"
          >
            <Avatar
              name={student.name}
              colorClass={student.avatarColor}
              size="md"
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              {/* Student Name — Click opens user profile */}
              <span
                onClick={handleProfileNavigation}
                title="View user profile"
                className="font-bold text-sm text-[#FDFDFD] hover:text-[#B36357] hover:underline underline-offset-2 transition-colors cursor-pointer"
              >
                {student.name}
              </span>
              {student.match !== null && <MatchScoreBadge value={student.match} />}
            </div>
            <p className="text-xs text-[#9E9B9A] mb-1">
              Shared subjects: {subjectText || "Unavailable"}
            </p>
            {student.reason && <p className="text-xs text-[#737171] italic">{student.reason}</p>}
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
            disabled={!student.canInvite}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] ${
              !student.canInvite
                ? 'bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#22C55E]'
                : 'bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12]'
            }`}
          >
            <Send className={`h-3.5 w-3.5 ${!student.canInvite ? 'text-[#22C55E]' : 'text-[#0D0F12]'}`} />
            {student.canInvite ? 'Invite' : student.status}
          </button>
        </div>
      </div>
    </div>
  );
}
