import React from 'react';
import { Calendar, Play, Users, ArrowRight } from 'lucide-react';
import { upcomingSessions } from './data/dashboard-data';

const mockAvatars = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=64&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=64&q=80",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=64&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=64&q=80",
];

export default function UpcomingSessions() {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Upcoming Sessions</h2>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">Your scheduled study blocks</p>
        </div>
        <a href="/study-rooms"
          className="text-[11px] text-[#94A3B8] hover:text-[#D98372] flex items-center gap-1 transition-colors">
          All rooms <ArrowRight className="w-3 h-3" />
        </a>
      </div>

      <div className="bg-[#181F32] border border-white/[0.06] rounded-xl overflow-hidden divide-y divide-white/[0.04]">
        {upcomingSessions.map((session) => {
          const visible = mockAvatars.slice(0, Math.min(session.participants, 3));
          const overflow = session.participants - visible.length;

          return (
            <div
              key={session.id}
              className="flex items-center justify-between px-4 py-3.5 gap-3 hover:bg-white/[0.02] transition-colors duration-150 group"
            >
              {/* Time indicator */}
              <div className="shrink-0 text-center w-10">
                <p className="text-[11px] font-semibold text-[#94A3B8] font-mono">
                  {session.time}
                </p>
              </div>

              {/* Separator line */}
              <div className="w-px h-8 bg-white/[0.06] shrink-0" />

              {/* Session info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-[#F8FAFC] truncate">{session.roomName}</span>
                  {session.live && (
                    <span className="flex items-center gap-1 text-[8px] font-bold text-[#10B981] bg-[#10B981]/10 px-1.5 py-0.5 rounded-full shrink-0 uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                      Live
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[#94A3B8] mt-0.5">{session.subject}</p>
              </div>

              {/* Avatars + Join */}
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden sm:flex -space-x-1.5">
                  {visible.map((src, i) => (
                    <img key={i} src={src} alt="" className="w-5 h-5 rounded-full border border-[#181F32] object-cover" />
                  ))}
                  {overflow > 0 && (
                    <div className="w-5 h-5 rounded-full border border-[#181F32] bg-[#1E2640] flex items-center justify-center text-[8px] font-bold text-[#94A3B8]">
                      +{overflow}
                    </div>
                  )}
                </div>

                <a
                  href={`/study-rooms/${session.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all duration-150
                  ${session.live
                    ? 'bg-[#D98372] hover:bg-[#c87565] text-white'
                    : 'border border-white/[0.08] text-[#94A3B8] hover:border-white/[0.16] hover:text-[#F8FAFC]'
                  }`}
                >
                  {session.live ? <Play className="w-3 h-3" /> : null}
                  Join
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
