import React from 'react';
import VideoTile from './VideoTile';
import { useAuth } from '@/context/AuthContext';

export default function VideoStrip() {
  const { profile } = useAuth();
  
  const mockParticipants = [
    {
      id: 'self',
      name: profile?.full_name || 'You',
      initials: profile?.full_name ? profile.full_name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'Y',
      isMuted: false,
      isCameraOff: false,
      isSelf: true,
      isActiveSpeaker: false,
    },
    {
      id: 'p1',
      name: 'Priya Sharma',
      initials: 'PS',
      isMuted: false,
      isCameraOff: false,
      isSelf: false,
      isActiveSpeaker: true,
    },
    {
      id: 'p2',
      name: 'Rohan Desai',
      initials: 'RD',
      isMuted: true,
      isCameraOff: false,
      isSelf: false,
      isActiveSpeaker: false,
    },
    {
      id: 'p3',
      name: 'Ananya Iyer',
      initials: 'AI',
      isMuted: true,
      isCameraOff: true,
      isSelf: false,
      isActiveSpeaker: false,
    },
  ];

  return (
    <div className="w-full px-4 py-3 shrink-0">
      <div className="flex gap-2 overflow-x-auto scrollbar-none snap-x snap-mandatory">
        {mockParticipants.map((p, i) => (
          <VideoTile
            key={p.id}
            participant={p}
            isSelf={p.isSelf}
            isActiveSpeaker={p.isActiveSpeaker}
            index={i}
          />
        ))}
      </div>
    </div>
  );
}
