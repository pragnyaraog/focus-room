import React, { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { aiRecommended } from './data/study-rooms-data';
import { Sparkles, History, ArrowRight } from 'lucide-react';

export default function SidebarWidgets({ searchQuery = '', rooms = [], recentlyJoinedRooms = [] }) {
  const router = useRouter();

  // Compute dynamic AI recommendations based on search queries
  const dynamicRecommendations = useMemo(() => {
    if (!searchQuery.trim()) {
      return aiRecommended;
    }

    const query = searchQuery.toLowerCase().trim();
    const subjects = ['physics', 'chemistry', 'mathematics', 'computer science', 'biology'];
    let targetSubject = '';

    // 1. If user typed a subject directly
    if (subjects.includes(query)) {
      targetSubject = query;
    } else {
      // 2. If user entered a room name, find that room and extract its subject
      const matchedRoom = rooms.find((r) => r.name.toLowerCase().includes(query));
      if (matchedRoom) {
        targetSubject = matchedRoom.subject.toLowerCase();
      }
    }

    // 3. Fallback: check if query matches any part of a room's subject name
    if (!targetSubject) {
      const fallbackRoom = rooms.find((r) => r.subject.toLowerCase().includes(query));
      if (fallbackRoom) {
        targetSubject = fallbackRoom.subject.toLowerCase();
      }
    }

    if (targetSubject) {
      // Recommend other rooms matching the subject
      const matchingRooms = rooms
        .filter((r) => r.subject.toLowerCase() === targetSubject)
        .map((r) => ({
          id: r.id,
          name: r.name,
          subject: r.subject,
          aiMatch: Math.min(99, Math.max(90, r.aiMatch || 95)),
        }));

      if (matchingRooms.length > 0) {
        return matchingRooms.slice(0, 3);
      }
    }

    // Fallback: return rooms that match the search query directly by name
    const textMatches = rooms
      .filter((r) => r.name.toLowerCase().includes(query))
      .map((r) => ({
        id: r.id,
        name: r.name,
        subject: r.subject,
        aiMatch: 92,
      }));

    if (textMatches.length > 0) {
      return textMatches.slice(0, 3);
    }

    return aiRecommended;
  }, [searchQuery, rooms]);

  const handleNavigateRoom = (roomId) => {
    if (!roomId) return;
    const cleanId = String(roomId).replace(/^rec-dyn-/, '');
    window.open(`/study-rooms/${cleanId}`, '_blank');
  };

  return (
    <div className="space-y-6">
      
      {/* AI Recommended */}
      <div className="bg-surface border border-[#2A2D33] rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-4 h-4 text-[#8B5CF6]" />
          <h3 className="font-heading font-semibold text-ink text-sm">AI Recommended</h3>
        </div>
        <div className="space-y-3">
          {dynamicRecommendations.map(room => (
            <div
              key={room.id}
              onClick={() => handleNavigateRoom(room.id)}
              className="group flex items-center justify-between p-3 rounded-lg border border-[#2A2D33] hover:border-[#8B5CF6]/50 bg-[#0D0F12] transition-colors cursor-pointer"
            >
              <div>
                <p className="text-sm font-medium text-ink group-hover:text-ink">{room.name}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] text-ink-muted font-mono">{room.subject}</span>
                  <span className="text-[10px] text-[#8B5CF6] font-medium">{room.aiMatch}% Match</span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-[#8B5CF6] transition-colors" />
            </div>
          ))}
        </div>
      </div>

      {/* Recently Joined */}
      <div className="bg-surface border border-[#2A2D33] rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <History className="w-4 h-4 text-ink-secondary" />
          <h3 className="font-heading font-semibold text-ink text-sm">Recently Joined</h3>
        </div>
        <div className="space-y-3">
          {recentlyJoinedRooms.length > 0 ? (
            recentlyJoinedRooms.map(room => (
              <div
                key={room.id}
                onClick={() => handleNavigateRoom(room.id)}
                className="group flex items-center justify-between p-3 rounded-lg hover:bg-white/[0.02] transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-ink-secondary group-hover:text-ink">{room.name}</p>
                  <p className="text-[10px] text-ink-muted mt-1">{room.lastJoined}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-ink transition-colors opacity-0 group-hover:opacity-100" />
              </div>
            ))
          ) : (
            <p className="text-xs text-ink-muted px-1">You haven't joined any rooms yet.</p>
          )}
        </div>
      </div>

    </div>
  );
}
