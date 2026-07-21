import React from 'react';
import { Clock } from 'lucide-react';

export default function PreviousMatchesCard({ matches = [] }) {
  const hasMatches = matches && matches.length > 0;
  return (
    <div className="rounded-xl border border-[#2A2D33] bg-[#1D1D22] p-5 mt-5">
      <div className="flex items-center gap-1.5 mb-4">
        <Clock className="h-3.5 w-3.5 text-[#737171]" />
        <span className="text-[10px] font-bold tracking-wider uppercase text-[#737171]">
          PREVIOUS MATCHES
        </span>
      </div>
      {!hasMatches ? (
        <p className="text-xs text-[#737171] py-1 font-medium">No previous matches yet</p>
      ) : (
        <div className="space-y-2.5">
          {matches.map((m) => (
            <div
              key={m.name}
              className="flex items-center justify-between text-xs"
            >
              <span className="text-[#FDFDFD] font-semibold">{m.name}</span>
              <span className="text-[#737171] font-medium">{m.timeAgo}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
