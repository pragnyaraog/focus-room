"use client";

import React from 'react';
import { Sparkles, Languages, Calendar, Send, CheckCircle2 } from 'lucide-react';
import Avatar from '../common/Avatar';

export default function MatchDetailPanel({ student, onSchedule, onFollow }) {
  if (!student) {
    return (
      <div className="rounded-xl border border-[#2A2D33] bg-[#1D1D22] p-10 flex items-center justify-center text-center min-h-[340px]">
        <p className="text-[#737171] text-xs font-medium">
          Select a match to see details
        </p>
      </div>
    );
  }

  const isInvited = student.status === 'invited';

  return (
    <div className="rounded-xl border border-[#2A2D33] bg-[#1D1D22] p-6">
      <div className="flex flex-col items-center text-center mb-5">
        <Avatar
          name={student.name}
          colorClass={student.avatarColor}
          online={student.online}
          size="lg"
        />
        <h3 className="mt-3.5 text-base font-bold text-[#FDFDFD]">
          {student.name}
        </h3>
        <p className="text-[11px] text-[#9E9B9A] mt-0.5 font-medium">
          {student.timezone} · Exam: {student.exam}
        </p>
        <div className="mt-3 flex items-center justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8B5CF6]/15 text-[#8B5CF6] px-3.5 py-1.5 text-xs font-semibold select-none">
            <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
            {student.match}% Compatibility Score
          </span>
        </div>
      </div>

      <div className="h-px bg-[#2A2D33] mb-5" />

      {/* Invite Sent Banner */}
      {isInvited && (
        <div className="mb-5 bg-[#22C55E]/8 rounded-xl p-4 border border-[#22C55E]/20">
          <div className="flex items-center gap-1.5 mb-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
            <span className="text-[10px] font-bold tracking-wide uppercase text-[#22C55E]">
              Invite Sent
            </span>
          </div>
          {student.inviteMessage && (
            <p className="text-xs leading-relaxed text-[#9E9B9A] italic">
              &quot;{student.inviteMessage}&quot;
            </p>
          )}
        </div>
      )}

      {/* Matched Because AI Block */}
      <div className="mb-5 bg-[#8B5CF6]/5 rounded-xl p-4 border border-[#8B5CF6]/10">
        <div className="flex items-center gap-1.5 mb-2">
          <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
          <span className="text-[10px] font-bold tracking-wide uppercase text-[#8B5CF6]">
            Matched because
          </span>
        </div>
        <p className="text-xs leading-relaxed text-[#9E9B9A]">
          {student.reason}
        </p>
      </div>

      <div className="space-y-2.5 mb-5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#737171] font-medium">Language:</span>
          <span className="flex items-center gap-1.5 text-[#FDFDFD] font-semibold">
            <Languages className="h-3.5 w-3.5 text-[#737171]" />
            {student.language}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#737171] font-medium">Availability:</span>
          <span className="text-[#FDFDFD] font-semibold">{student.availability}</span>
        </div>
      </div>

      {/* Strengths */}
      <div className="mb-6">
        <p className="text-xs text-[#737171] mb-2 font-medium">Strengths:</p>
        <div className="flex flex-wrap gap-1.5">
          {(student.strengths || []).map((s) => (
            <span
              key={s}
              className="rounded-full border border-[#2A2D33] px-2.5 py-0.5 text-[9px] font-medium text-[#9E9B9A] bg-[#0D0F12]/30"
            >
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-2">
        <button
          onClick={() => onSchedule(student)}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#B36357] hover:bg-[#C96C5E] py-2.5 text-xs font-bold text-[#0D0F12] transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
        >
          {isInvited ? (
            <>
              <Send className="h-3.5 w-3.5" />
              Open Study Session
            </>
          ) : (
            <>
              <Calendar className="h-3.5 w-3.5" />
              Schedule Study Session
            </>
          )}
        </button>
      </div>
    </div>
  );
}
