import React, { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Users, Clock, Radio, Sparkles, Bookmark, MoreHorizontal, Calendar, Lock, Globe } from 'lucide-react';
import { joinRoom } from '@/app/actions/rooms';

export default function RoomCard({ room, onJoinPrivate, onJoinSuccess }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleJoinClick = (e) => {
    e.stopPropagation();
    if (room.isPrivate) {
      // Private room — open code modal in parent
      if (onJoinPrivate) onJoinPrivate(room);
    } else {
      // Public room — call join Server Action then open room
      startTransition(async () => {
        const { error } = await joinRoom(room.id);
        if (error && error.error === 'room_full') {
          alert('This room is full.');
          return;
        }
        if (onJoinSuccess) onJoinSuccess(room);
        window.open(`/study-rooms/${room.id}`, '_blank');
      });
    }
  };

  return (
    <div className="bg-surface border border-[#2A2D33] rounded-xl p-5 hover:border-accent/50 transition-colors group relative flex flex-col">
      {/* Top Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-sm ${
              room.isLive ? 'bg-success/10 text-success' : 'bg-accent/10 text-accent'
            }`}>
              {room.isLive ? 'LIVE' : 'UPCOMING'}
            </span>
            <span className="text-[10px] font-mono text-ink-muted border border-[#2A2D33] px-2 py-0.5 rounded-sm">
              {room.subject}
            </span>
            <span className="text-[10px] font-mono text-ink-muted border border-[#2A2D33] px-2 py-0.5 rounded-sm flex items-center gap-1">
              {room.isPrivate ? (
                <>
                  <Lock className="w-2.5 h-2.5 text-accent" />
                  Private
                </>
              ) : (
                <>
                  <Globe className="w-2.5 h-2.5 text-success" />
                  Public
                </>
              )}
            </span>
          </div>
          <h3 className="font-heading font-semibold text-lg text-ink group-hover:text-accent transition-colors line-clamp-1">
            {room.name}
          </h3>
        </div>
        <button className="text-ink-muted hover:text-ink p-1">
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </div>

      {/* Description */}
      <p className="text-sm text-ink-secondary line-clamp-2 mb-5 flex-1">
        {room.description}
      </p>

      {/* Host and Meta */}
      <div className="flex items-center gap-3 mb-5 text-xs text-ink-muted">
        <div className="flex items-center gap-2">
          <img src={room.host.avatar} alt={room.host.name} className="w-5 h-5 rounded-full object-cover" />
          <span className="font-medium text-ink-secondary">{room.host.name}</span>
        </div>
        <span>•</span>
        <span>{room.difficulty}</span>
        <span>•</span>
        <span>{room.language}</span>
      </div>

      {/* Footer / Actions */}
      <div className="flex items-center justify-between pt-4 border-t border-[#2A2D33]">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-xs text-ink-muted font-mono">
            {room.isLive ? (
              <><Clock className="w-3.5 h-3.5 text-accent" /> {room.timer || '00:00:00'}</>
            ) : (
              <><Calendar className="w-3.5 h-3.5" /> {room.startTime}</>
            )}
          </div>
          {room.createdLabel && (
            <div className="text-[10px] text-ink-muted">
              Created: {room.createdLabel}
            </div>
          )}
          <div className="flex items-center gap-1 text-[11px] text-[#8B5CF6] font-medium">
            <Sparkles className="w-3 h-3" /> {room.aiMatch}% Match
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Avatars */}
          <div className="flex -space-x-2 mr-2">
            {room.participants.map((p) => (
              <img key={p.id} src={p.avatar} alt="participant" className="w-6 h-6 rounded-full border-2 border-surface object-cover" />
            ))}
            <div className="w-6 h-6 rounded-full border-2 border-surface bg-[#2A2D33] flex items-center justify-center text-[9px] font-bold text-ink">
              +{Math.max(0, room.maxMembers - room.currentMembers)}
            </div>
          </div>
          
          <button className="p-2 text-ink-muted hover:text-ink hover:bg-white/[0.04] rounded-lg transition-colors">
            <Bookmark className="w-4 h-4" />
          </button>
          <button
            onClick={handleJoinClick}
            disabled={isPending}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors shadow-lg shadow-accent/20 bg-accent text-white ${
              isPending ? 'opacity-60 cursor-not-allowed' : 'hover:bg-accent-hover'
            }`}
          >
            {isPending ? 'Joining…' : room.isPrivate ? 'Enter Code' : 'Join Room'}
          </button>
        </div>
      </div>
    </div>
  );
}
