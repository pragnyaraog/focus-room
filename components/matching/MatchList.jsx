import React from 'react';
import { AlertTriangle } from 'lucide-react';
import MatchListItem from './MatchListItem';

function SkeletonRow() {
  return (
    <div className="w-full rounded-xl border-2 border-[#2A2D33] bg-[#1D1D22]/40 p-4 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div className="w-12 h-12 rounded-full bg-[#2A2D33] shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center gap-2">
              <div className="h-4 w-28 bg-[#2A2D33] rounded" />
              <div className="h-4 w-16 bg-[#2A2D33] rounded-full" />
            </div>
            <div className="h-3 w-40 bg-[#2A2D33] rounded" />
            <div className="h-3 w-56 bg-[#2A2D33] rounded" />
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          <div className="h-8 w-16 bg-[#2A2D33] rounded-lg" />
          <div className="h-8 w-16 bg-[#2A2D33] rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export default function MatchList({
  students = [],
  selectedId,
  onSelect,
  onChat,
  onInvite,
  onFollow,
  isLoading = false,
  hasError = false,
  onRetry,
  onClearFilters,
}) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="rounded-xl border-2 border-[#2A2D33] bg-[#1D1D22] p-12 text-center flex flex-col items-center justify-center">
        <AlertTriangle className="h-6 w-6 text-[#B36357] mb-3 animate-pulse" />
        <p className="text-[#FDFDFD] font-semibold mb-1">Couldn't load matches</p>
        <p className="text-xs text-[#737171] mb-4">Something went wrong while fetching recommended partners.</p>
        <button
          onClick={onRetry}
          className="rounded-lg bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] text-xs font-bold px-4 py-2 transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
        >
          Retry
        </button>
      </div>
    );
  }

  if (students.length === 0) {
    return (
      <div className="rounded-xl border-2 border-[#2A2D33] bg-[#1D1D22] p-12 text-center flex flex-col items-center justify-center">
        <p className="text-[#FDFDFD] font-semibold mb-1">No matches found for these filters</p>
        <p className="text-xs text-[#737171] mb-4">Try broadening your search query, status, or subject filters.</p>
        <button
          onClick={onClearFilters}
          className="rounded-lg bg-[#B36357] hover:bg-[#C96C5E] text-[#0D0F12] text-xs font-bold px-4 py-2 transition duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
        >
          Clear filters
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {students.map((student) => (
        <MatchListItem
          key={student.id}
          student={student}
          isSelected={student.id === selectedId}
          onSelect={onSelect}
          onChat={onChat}
          onInvite={onInvite}
          onFollow={onFollow}
        />
      ))}
    </div>
  );
}
