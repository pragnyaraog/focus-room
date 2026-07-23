import React from "react";
import { Radio, Clock3 } from "lucide-react";
import SectionHeader from "./SectionHeader";
import { recentRooms } from "./data/dashboard-data";

export default function RecentlyJoinedRooms() {
  return (
    <section>
      <SectionHeader
        title="Recently Joined Rooms"
        subtitle={`${recentRooms.length} rooms`}
        icon={Radio}
        action={{ label: "Browse", href: "/study-rooms" }}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {recentRooms.map((room) => (
          <a
            key={room.id}
            href={`/study-rooms/${room.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="surface-card group p-4 flex flex-col gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-heading text-[14px] font-semibold text-ink group-hover:text-white transition-colors leading-snug">
                {room.name}
              </h4>
              {room.active && (
                <span className="w-2 h-2 rounded-full bg-success shrink-0 mt-1.5" />
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
              <span className="px-1.5 py-0.5 rounded border border-line bg-surface">
                {room.subject}
              </span>
              <span>{room.members} members</span>
            </div>
            <p className="text-[11px] text-ink-dim font-mono">{room.lastActive}</p>
          </a>
        ))}
      </div>
    </section>
  );
}
