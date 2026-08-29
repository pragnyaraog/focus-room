"use client";

import React from 'react';
import { Sparkles, Languages, Calendar, Send, CheckCircle2, UserPlus, UserCheck, UserX, Clock, MessageCircle } from 'lucide-react';
import Avatar from '../common/Avatar';

export default function MatchDetailPanel({
  student,
  onSchedule,
  onFollow,
  relationship = 'none',      // 'none' | 'request_sent' | 'request_received' | 'partners'
  requestId = null,
  onSendRequest,
  onCancelRequest,
  onAcceptRequest,
  onDeclineRequest,
  onRemovePartner,
  onChat,
  actionLoading = false,
}) {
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
  const isPartner = relationship === 'partners';
  const isRequestSent = relationship === 'request_sent';
  const isRequestReceived = relationship === 'request_received';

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
        <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8B5CF6]/15 text-[#8B5CF6] px-3.5 py-1.5 text-xs font-semibold select-none">
            <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
            {student.match}% Compatibility Score
          </span>
          {isPartner && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 text-[#22C55E] px-2.5 py-1 text-[10px] font-semibold select-none">
              <UserCheck className="h-3 w-3" />
              Partner
            </span>
          )}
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

      {/* Incoming Request Banner */}
      {isRequestReceived && (
        <div className="mb-5 bg-[#FBBF24]/8 rounded-xl p-4 border border-[#FBBF24]/20">
          <div className="flex items-center gap-1.5 mb-1">
            <UserPlus className="h-3.5 w-3.5 text-[#FBBF24]" />
            <span className="text-[10px] font-bold tracking-wide uppercase text-[#FBBF24]">
              Wants to be your partner
            </span>
          </div>
          <p className="text-[11px] text-[#9E9B9A]">
            Accept to start studying together
          </p>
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
        {/* Study session button — always visible */}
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

        {/* Partner request buttons — driven by relationship state */}
        {isPartner && (
          <div className="flex gap-2">
            {onChat && (
              <button
                onClick={() => onChat(student)}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-[#2A2D33] hover:border-[#B36357]/30 py-2 text-xs font-semibold text-[#FDFDFD] transition duration-150"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#9E9B9A]" />
                Chat
              </button>
            )}
            <button
              onClick={() => onRemovePartner && onRemovePartner(student.id)}
              disabled={actionLoading}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-[#2A2D33] hover:border-red-500/30 py-2 text-xs font-semibold text-[#9E9B9A] hover:text-red-400 transition duration-150 disabled:opacity-50"
            >
              <UserX className="h-3.5 w-3.5" />
              Remove Partner
            </button>
          </div>
        )}

        {isRequestSent && (
          <button
            onClick={() => onCancelRequest && onCancelRequest(requestId)}
            disabled={actionLoading}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-[#2A2D33] hover:border-red-500/30 py-2 text-xs font-semibold text-[#9E9B9A] hover:text-red-400 transition duration-150 disabled:opacity-50"
          >
            <Clock className="h-3.5 w-3.5" />
            Cancel Request
          </button>
        )}

        {isRequestReceived && (
          <div className="flex gap-2">
            <button
              onClick={() => onAcceptRequest && onAcceptRequest(requestId)}
              disabled={actionLoading}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] py-2 text-xs font-bold text-white transition duration-150 disabled:opacity-50"
            >
              <UserCheck className="h-3.5 w-3.5" />
              Accept
            </button>
            <button
              onClick={() => onDeclineRequest && onDeclineRequest(requestId)}
              disabled={actionLoading}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg border border-[#2A2D33] hover:border-red-500/30 py-2 text-xs font-semibold text-[#9E9B9A] hover:text-red-400 transition duration-150 disabled:opacity-50"
            >
              <UserX className="h-3.5 w-3.5" />
              Decline
            </button>
          </div>
        )}

        {relationship === 'none' && onSendRequest && (
          <button
            onClick={() => onSendRequest(student)}
            disabled={actionLoading}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-[#2A2D33] hover:border-[#B36357]/40 py-2 text-xs font-semibold text-[#9E9B9A] hover:text-[#FDFDFD] transition duration-150 disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Study Partner
          </button>
        )}
      </div>
    </div>
  );
}

