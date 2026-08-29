import React from 'react';
import { ChevronRight } from 'lucide-react';

export default function MatchingHeader() {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider mb-3">
        <span className="text-[#737171] uppercase">HOME</span>
        <ChevronRight className="h-3 w-3 text-[#737171]" />
        <span className="text-[#B36357] uppercase">AI MATCH</span>
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-[#FDFDFD] mb-2">
        AI Study Matching
      </h1>
      <p className="text-[#9E9B9A] text-sm">
        Get matched with students studying the same subjects to schedule sessions or chat.
      </p>
    </div>
  );
}
