import React from 'react';
import { Calendar, AlertTriangle } from 'lucide-react';

const mockSessions = [
  {
    id: 1,
    time: "6:00 PM",
    roomName: "Calculus Deep Dive",
    subject: "Mathematics",
    participants: [
      { name: "Aarav", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=64&q=80" },
      { name: "Dev", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=64&q=80" },
      { name: "Neha", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=64&q=80" }
    ],
    overflow: 2
  },
  {
    id: 2,
    time: "7:30 PM",
    roomName: "Organic Mechanism Study",
    subject: "Chemistry",
    participants: [
      { name: "Rohan", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=64&q=80" },
      { name: "Kabir", avatar: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=64&q=80" }
    ],
    overflow: 0
  },
  {
    id: 3,
    time: "9:00 PM",
    roomName: "Data Structures Crash Co.",
    subject: "Computer Science",
    participants: [
      { name: "Priya", avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=64&q=80" },
      { name: "Maya", avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=64&q=80" },
      { name: "Amit", avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=64&q=80" }
    ],
    overflow: 5
  }
];

export default function UpcomingSessions({ hasError = false, onRetry }) {
  if (hasError) {
    return (
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-amber-500" />
          Upcoming Sessions
        </h3>
        <div className="flex flex-col items-center justify-center p-8 bg-[#12172A] border border-white/[0.08] rounded-2xl text-center">
          <AlertTriangle className="w-5 h-5 text-amber-500 mb-2" />
          <p className="text-sm text-slate-400">Couldn't load upcoming sessions</p>
          <button 
            onClick={onRetry} 
            className="mt-2 text-xs font-semibold text-amber-500 hover:underline"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-slate-100 tracking-tight flex items-center gap-2">
        <Calendar className="w-4 h-4 text-amber-500" />
        Upcoming Sessions
      </h3>

      <div className="bg-[#12172A] border border-white/[0.08] rounded-2xl overflow-hidden">
        {mockSessions.map((session, idx) => (
          <div 
            key={session.id} 
            className={`flex items-center justify-between p-4 ${
              idx !== mockSessions.length - 1 ? 'border-b border-white/[0.06]' : ''
            }`}
          >
            {/* Time Column */}
            <div className="w-16 flex-shrink-0">
              <span className="text-xs font-semibold text-slate-400">
                {session.time}
              </span>
            </div>

            {/* Room Info */}
            <div className="flex-1 min-w-0 pr-4">
              <h4 className="text-sm font-medium text-slate-100 truncate">
                {session.roomName}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                {session.subject}
              </p>
            </div>

            {/* Avatars Stack */}
            <div className="flex items-center mr-4">
              <div className="flex -space-x-1.5 overflow-hidden">
                {session.participants.map((p, pIdx) => (
                  <img
                    key={pIdx}
                    className="inline-block h-6 w-6 rounded-full ring-2 ring-[#12172A] object-cover"
                    src={p.avatar}
                    alt={p.name}
                  />
                ))}
              </div>
              {session.overflow > 0 && (
                <span className="text-[10px] font-medium text-slate-400 ml-2">
                  +{session.overflow}
                </span>
              )}
            </div>

            {/* Join Action */}
            <div>
              <a
                href={`/study-rooms/${session.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 bg-transparent border border-amber-500/80 hover:border-amber-400 hover:bg-amber-500/10 text-amber-500 hover:text-amber-400 text-xs font-semibold rounded-lg transition-all duration-150"
              >
                Join
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
