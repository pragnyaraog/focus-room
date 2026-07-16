import React from 'react';
import { MicOff, VideoOff } from 'lucide-react';

const TILE_GRADIENTS = [
  'from-[#2A1F1C] to-[#1D1614]',  // deep terracotta
  'from-[#1C2030] to-[#141824]',  // cool slate
  'from-[#1E2420] to-[#161C18]',  // deep forest
  'from-[#25201F] to-[#1A1716]',  // dark umber
];

export default function VideoTile({ participant, isSelf = false, isActiveSpeaker = false, index = 0 }) {
  const { name, initials, isMuted = false, isCameraOff = false } = participant;
  const gradient = TILE_GRADIENTS[index % TILE_GRADIENTS.length];

  return (
    <div
      className={`
        relative w-40 h-[90px] shrink-0 rounded-lg overflow-hidden
        bg-gradient-to-br ${gradient}
        transition-all duration-150
        ${isSelf
          ? 'ring-2 ring-[#B36357] ring-offset-1 ring-offset-[#0D0F12]'
          : isActiveSpeaker
          ? 'ring-2 ring-[#D98B7D] ring-offset-1 ring-offset-[#0D0F12]'
          : 'border border-[#2A2D33]'
        }
      `}
    >
      {/* Initials / Camera off fallback */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-2xl font-bold text-[#FDFDFD]/70 select-none tracking-wide">
          {initials}
        </span>
      </div>

      {/* Name label */}
      <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-1.5 py-1 bg-gradient-to-t from-black/70 via-black/30 to-transparent">
        <span className="text-[9px] font-medium text-[#FDFDFD] truncate">
          {isSelf ? 'You' : name}
        </span>
      </div>

      {/* Badge icons — bottom right */}
      <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
        {isMuted && (
          <div className="w-4 h-4 rounded-full bg-red-500/20 flex items-center justify-center">
            <MicOff className="w-2.5 h-2.5 text-red-400" />
          </div>
        )}
        {isCameraOff && (
          <div className="w-4 h-4 rounded-full bg-[#2A2D33]/80 flex items-center justify-center">
            <VideoOff className="w-2.5 h-2.5 text-[#9E9B9A]" />
          </div>
        )}
      </div>

      {/* Self badge */}
      {isSelf && (
        <div className="absolute top-1.5 left-1.5">
          <span className="text-[8px] font-bold text-[#B36357] bg-[#B36357]/10 border border-[#B36357]/20 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
            You
          </span>
        </div>
      )}
    </div>
  );
}
