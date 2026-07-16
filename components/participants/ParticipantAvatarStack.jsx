import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';

const defaultAvatars = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=64&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=64&q=80",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=64&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=64&q=80",
];

export default function ParticipantAvatarStack({ 
  avatars = defaultAvatars, 
  max = 3,
  className = "" 
}) {
  const visible = avatars.slice(0, max);
  const overflowCount = avatars.length - max;

  return (
    <div className={`flex items-center -space-x-1.5 overflow-hidden ${className}`}>
      {visible.map((src, i) => (
        <Avatar key={i} className="w-5 h-5 border border-[#1D1D22]">
          <AvatarImage src={src} />
          <AvatarFallback className="text-[8px]">P</AvatarFallback>
        </Avatar>
      ))}
      {overflowCount > 0 && (
        <div className="flex items-center justify-center w-5 h-5 rounded-full border border-[#1D1D22] bg-[#2A2D33] text-[8px] font-bold text-[#9E9B9A] z-10">
          +{overflowCount}
        </div>
      )}
    </div>
  );
}
