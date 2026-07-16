import React from "react";
import { Radio, Users, ArrowUpRight } from "lucide-react";

export default function UpcomingSessionCard({
  time,
  endTime,
  roomName,
  subject,
  participants,
  live,
}) {
  return (
    <div className="group flex items-center gap-4 px-4 h-16 rounded-lg border border-line bg-card hover:border-line-hover hover:bg-elevated/40 transition-colors duration-150">
      {/* Time block */}
      <div className="shrink-0 w-16 text-center">
        <p className="font-mono text-[14px] font-semibold text-accent">{time}</p>
        <p className="font-mono text-[10px] text-ink-dim">{endTime}</p>
      </div>

      <div className="h-8 w-px bg-line shrink-0" />

      {/* Room info */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h4 className="font-heading text-[14px] font-semibold text-ink truncate">
            {roomName}
          </h4>
          {live && (
            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-error/10 border border-error/30 text-[10px] font-mono uppercase text-error shrink-0">
              <Radio className="w-2.5 h-2.5" /> Live
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 mt-0.5 text-[11px] text-ink-muted font-mono">
          <span>{subject}</span>
          <span className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            {participants}
          </span>
        </div>
      </div>

      {/* Join */}
      <button
        className={`shrink-0 flex items-center gap-1 h-9 px-3.5 rounded-lg text-[12px] font-semibold transition-colors duration-150 ${
          live
            ? "bg-accent text-canvas hover:bg-amber-400"
            : "border border-line text-ink-secondary hover:text-ink hover:border-line-hover"
        }`}
      >
        {live ? "Join" : "Join"}
        <ArrowUpRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
