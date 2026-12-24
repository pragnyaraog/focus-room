"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { User, Sparkles, Languages, Calendar, Send, CheckCircle2, UserPlus, UserCheck, UserX, Clock, MessageCircle } from 'lucide-react';
import Avatar from '../common/Avatar';

export default function MatchDetailPanel({
  student,
  onSchedule,
  onRespond,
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
  const router = useRouter();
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
  const targetId = student.user_id;

  const handleProfileClick = () => {
    if (targetId) {
      router.push(`/profile/${targetId}`);
    }
  };

  return (
    <div className="rounded-xl border border-[#2A2D33] bg-[#1D1D22] p-6">
      <div className="flex flex-col items-center text-center mb-5">
        {/* Click Avatar to view user profile */}
        <div
          onClick={handleProfileClick}
          title="View user profile"
          className="cursor-pointer hover:scale-105 transition-transform"
        >
          <Avatar
            name={student.name}
            colorClass={student.avatarColor}
            online={student.online}
            size="lg"
          />
        </div>

        {/* Click Name to view user profile */}
        <h3
          onClick={handleProfileClick}
          title="View user profile"
          className="mt-3.5 text-base font-bold text-[#FDFDFD] hover:text-[#B36357] hover:underline underline-offset-2 transition-colors cursor-pointer"
        >
          {student.name}
        </h3>

        <div className="mt-3 flex items-center justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8B5CF6]/15 text-[#8B5CF6] px-3.5 py-1.5 text-xs font-semibold select-none">
            <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" />
            {student.match === null ? 'Score unavailable' : `${student.match}% compatibility`}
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
          onClick={handleProfileClick}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#2A2D33] hover:border-[#B36357]/60 hover:bg-[#1D1D22] py-2.5 text-xs font-bold text-[#FDFDFD] hover:text-[#B36357] transition duration-150 outline-none"
        >
          <User className="h-3.5 w-3.5" />
          View Full Profile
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
              onClick={() => onRemovePartner && onRemovePartner(student.user_id)}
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
        {student.canRespond && (
          <div className="flex gap-2">
            <button type="button" onClick={() => onRespond(student, true)}>Accept invitation</button>
            <button type="button" onClick={() => onRespond(student, false)}>Decline invitation</button>
          </div>
        )}
        {student.status === 'accepted' && (
          <button
            onClick={() => onSchedule(student)}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#B36357] py-2.5 text-xs font-bold text-[#0D0F12]"
          >
            <Calendar className="h-3.5 w-3.5" />
            Create private study room
          </button>
        )}
      </div>
    </div>
  );
}

