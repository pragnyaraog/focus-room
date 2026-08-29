"use client";

import React from 'react';
import { UserCheck, UserX, Clock, Users, ChevronDown, ChevronUp } from 'lucide-react';
import Avatar from '../common/Avatar';

function RequestRow({ req, onAccept, onDecline, onCancel, isOutgoing }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 border-b border-[#2A2D33]/40 last:border-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <Avatar name={req.other_name} size="sm" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#FDFDFD] truncate">{req.other_name}</p>
          {req.message && (
            <p className="text-[10px] text-[#737171] truncate max-w-[160px]">"{req.message}"</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {isOutgoing ? (
          <button
            onClick={() => onCancel(req.id)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#2A2D33] hover:border-red-500/30 text-[10px] font-semibold text-[#9E9B9A] hover:text-red-400 transition duration-150"
          >
            <Clock className="h-3 w-3" />
            Cancel
          </button>
        ) : (
          <>
            <button
              onClick={() => onAccept(req.id)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[10px] font-bold text-white transition duration-150"
            >
              <UserCheck className="h-3 w-3" />
              Accept
            </button>
            <button
              onClick={() => onDecline(req.id)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#2A2D33] hover:border-red-500/30 text-[10px] font-semibold text-[#9E9B9A] hover:text-red-400 transition duration-150"
            >
              <UserX className="h-3 w-3" />
              Decline
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function PartnerRequestsPanel({
  incoming = [],
  outgoing = [],
  onAccept,
  onDecline,
  onCancel,
}) {
  const [open, setOpen] = React.useState(true);
  const total = incoming.length + outgoing.length;

  if (total === 0) return null;

  return (
    <div className="rounded-xl border border-[#2A2D33] bg-[#1D1D22] overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#22262D]/40 transition duration-150"
      >
        <div className="flex items-center gap-2">
          <Users className="h-3.5 w-3.5 text-[#9E9B9A]" />
          <span className="text-xs font-semibold text-[#FDFDFD]">Partner Requests</span>
          {incoming.length > 0 && (
            <span className="min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[#B36357] text-[#0D0F12] text-[9px] font-black px-1">
              {incoming.length}
            </span>
          )}
        </div>
        {open ? <ChevronUp className="h-3.5 w-3.5 text-[#737171]" /> : <ChevronDown className="h-3.5 w-3.5 text-[#737171]" />}
      </button>

      {open && (
        <div className="px-4 pb-3">
          {incoming.length > 0 && (
            <>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737171] mb-2">
                Incoming ({incoming.length})
              </p>
              {incoming.map(req => (
                <RequestRow
                  key={req.id}
                  req={req}
                  onAccept={onAccept}
                  onDecline={onDecline}
                  onCancel={onCancel}
                  isOutgoing={false}
                />
              ))}
            </>
          )}

          {outgoing.length > 0 && (
            <div className={incoming.length > 0 ? 'mt-3' : ''}>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#737171] mb-2">
                Sent ({outgoing.length})
              </p>
              {outgoing.map(req => (
                <RequestRow
                  key={req.id}
                  req={req}
                  onAccept={onAccept}
                  onDecline={onDecline}
                  onCancel={onCancel}
                  isOutgoing={true}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
