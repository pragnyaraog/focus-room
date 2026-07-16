'use client';
import React, { useState, useEffect, useRef } from 'react';
import { Users, PencilLine, Check, UserPlus, LogOut } from 'lucide-react';
import ParticipantAvatarStack from '../participants/ParticipantAvatarStack';

const defaultParticipants = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=64&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=64&q=80",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=64&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=64&q=80",
];

export default function RoomHeader({ onInvite, onLeave }) {
  const [roomName, setRoomName] = useState('Organic Chemistry — Reaction Mechanisms');
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(roomName);
  const [elapsed, setElapsed] = useState(0);
  const inputRef = useRef(null);

  // Session timer
  useEffect(() => {
    const id = setInterval(() => setElapsed(s => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  const startEdit = () => {
    setEditValue(roomName);
    setIsEditing(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const commitEdit = () => {
    const trimmed = editValue.trim();
    if (trimmed) setRoomName(trimmed);
    setIsEditing(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') commitEdit();
    if (e.key === 'Escape') setIsEditing(false);
  };

  return (
    <header className="h-14 shrink-0 flex items-center justify-between px-4 md:px-6 bg-[#1D1D22] border-b border-[#2A2D33] z-20">
      {/* Left — Room name + participant count */}
      <div className="flex items-center gap-3 min-w-0">
        {isEditing ? (
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              value={editValue}
              onChange={e => setEditValue(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={handleKeyDown}
              className="bg-[#0D0F12] border border-[#B36357]/50 rounded-lg px-2 py-1 text-sm font-semibold text-[#FDFDFD] focus:outline-none focus:border-[#B36357] w-72 transition-colors"
            />
            <button
              onClick={commitEdit}
              className="p-1 rounded-md text-[#B36357] hover:bg-[#B36357]/10 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={startEdit}
            className="group flex items-center gap-1.5 min-w-0"
            title="Click to rename"
          >
            <span className="text-sm font-semibold text-[#FDFDFD] truncate border-b border-transparent group-hover:border-dashed group-hover:border-[#737171] transition-all duration-150">
              {roomName}
            </span>
            <PencilLine className="w-3 h-3 text-[#737171] opacity-0 group-hover:opacity-100 shrink-0 transition-opacity duration-150" />
          </button>
        )}

        <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 bg-[#0D0F12] border border-[#2A2D33] rounded-full text-[10px] text-[#9E9B9A] shrink-0">
          <ParticipantAvatarStack avatars={defaultParticipants} max={3} />
          <Users className="w-3 h-3 ml-0.5" />
          <span>4 participants</span>
        </div>
      </div>

      {/* Center — Timer */}
      <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-[#B36357] animate-pulse" />
        <span className="font-mono text-xs text-[#737171] tracking-widest">{mm}:{ss}</span>
      </div>

      {/* Right — Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onInvite}
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A2D33] bg-transparent text-[#9E9B9A] hover:border-[#B36357]/40 hover:text-[#FDFDFD] text-[11px] font-semibold transition-all duration-150"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Invite
        </button>
        <button
          onClick={onLeave}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/20 bg-transparent text-red-400/80 hover:border-red-500/40 hover:text-red-400 text-[11px] font-semibold transition-all duration-150"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Leave Room</span>
        </button>
      </div>
    </header>
  );
}
