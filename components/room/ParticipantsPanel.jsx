'use client';

import React from 'react';
import { Users, Mic, MicOff, Video, VideoOff, Hand, Star } from 'lucide-react';

const mockParticipants = [
  { id: 'self', name: 'Aarav Mehta', initials: 'AM', isMuted: false, isCameraOff: false, handRaised: false, isHost: true, activeSpeaker: false, src: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=64&q=80" },
  { id: 'p1', name: 'Priya Sharma', initials: 'PS', isMuted: false, isCameraOff: false, handRaised: true, isHost: false, activeSpeaker: true, src: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=64&q=80" },
  { id: 'p2', name: 'Rohan Desai', initials: 'RD', isMuted: true, isCameraOff: false, handRaised: false, isHost: false, activeSpeaker: false, src: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=64&q=80" },
  { id: 'p3', name: 'Ananya Iyer', initials: 'AI', isMuted: true, isCameraOff: true, handRaised: false, isHost: false, activeSpeaker: false, src: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=64&q=80" },
];

export default function ParticipantsPanel() {
  return (
    <div className="w-[200px] shrink-0 h-full bg-[#121826] border-r border-white/[0.06] flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.04] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[#D98372]" />
          <span className="text-xs font-semibold text-[#F8FAFC]">Students</span>
        </div>
        <span className="text-[10px] bg-white/[0.04] text-[#94A3B8] border border-white/[0.05] px-1.5 py-0.5 rounded-full font-semibold">
          {mockParticipants.length}
        </span>
      </div>

      {/* Participant list */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-2.5 scrollbar-none">
        {mockParticipants.map((p) => (
          <div 
            key={p.id}
            className={`flex flex-col gap-1 p-2 rounded-lg transition-colors border
              ${p.activeSpeaker 
                ? 'bg-[#D98372]/5 border-[#D98372]/20' 
                : 'border-transparent hover:bg-white/[0.02]'
              }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="relative shrink-0">
                  <img src={p.src} alt={p.name} className="w-6 h-6 rounded-full object-cover border border-white/[0.08]" />
                  {p.activeSpeaker && (
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D98372] opacity-75" />
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#D98372]" />
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#F8FAFC] truncate flex items-center gap-1">
                    {p.name.split(' ')[0]} 
                    {p.isHost && <Star className="w-2.5 h-2.5 text-[#FBBF24] fill-[#FBBF24]/10 shrink-0" />}
                  </p>
                </div>
              </div>

              {/* Status icons */}
              <div className="flex items-center gap-1 shrink-0">
                {p.handRaised && <Hand className="w-3 h-3 text-[#FBBF24] fill-[#FBBF24]/10 animate-bounce" />}
                {p.isMuted ? (
                  <MicOff className="w-2.5 h-2.5 text-red-400" />
                ) : (
                  <Mic className="w-2.5 h-2.5 text-[#10B981]" />
                )}
                {p.isCameraOff ? (
                  <VideoOff className="w-2.5 h-2.5 text-[#94A3B8]" />
                ) : (
                  <Video className="w-2.5 h-2.5 text-[#94A3B8]" />
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
