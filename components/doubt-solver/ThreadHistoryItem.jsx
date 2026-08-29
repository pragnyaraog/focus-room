"use client";

import React from 'react';
import { MessageSquare, Trash2 } from 'lucide-react';

export default function ThreadHistoryItem({
  thread,
  isActive = false,
  collapsed = false,
  onSelect,
  onDelete,
}) {
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(thread.id);
    }
  };

  if (collapsed) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(thread.id)}
        onKeyDown={handleKeyDown}
        aria-pressed={isActive}
        className={`relative flex items-center justify-center h-10 w-10 mx-auto rounded-lg transition duration-150 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] group ${
          isActive ? 'bg-[#232328] text-[#B36357]' : 'text-[#9E9B9A] hover:bg-[#1D1D22] hover:text-[#FDFDFD]'
        }`}
        title={thread.title}
      >
        {/* Active side indicator */}
        {isActive && <div className="absolute left-0 top-2 bottom-2 w-[3px] bg-[#B36357] rounded-r" />}

        <MessageSquare className="h-4 w-4" />

        {/* Floating tooltip */}
        <div className="absolute left-12 px-2.5 py-1.5 bg-[#1D1D22] border border-[#2A2D33] text-[10px] font-semibold text-[#FDFDFD] rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition duration-150 whitespace-nowrap z-50 shadow-2xl pointer-events-none select-none">
          {thread.title}
        </div>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(thread.id)}
      onKeyDown={handleKeyDown}
      aria-pressed={isActive}
      className={`relative flex items-center justify-between px-3 py-2.5 rounded-lg transition duration-150 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[#B36357] group select-none ${
        isActive
          ? 'bg-[#232328] text-[#FDFDFD]'
          : 'text-[#9E9B9A] hover:bg-[#1D1D22] hover:text-[#FDFDFD]'
      }`}
    >
      {/* Active side indicator */}
      {isActive && <div className="absolute left-0 top-2.5 bottom-2.5 w-[3px] bg-[#B36357] rounded-r" />}

      {/* Title & Icon container */}
      <div className="flex items-center gap-2 min-w-0 mr-2 flex-1">
        <MessageSquare className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#B36357]' : 'text-[#737171] group-hover:text-[#9E9B9A]'}`} />
        <span className="text-xs font-semibold truncate leading-none">
          {thread.title}
        </span>
      </div>

      {/* Delete button (only visible on hover, stops propagation to avoid selection trigger) */}
      <div onClick={(e) => e.stopPropagation()} className="shrink-0 flex items-center">
        <button
          onClick={() => onDelete(thread.id)}
          className="p-1 rounded text-[#737171] hover:text-red-400 hover:bg-[#2A2D33]/60 transition opacity-0 group-hover:opacity-100 duration-150 outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]"
          title="Delete thread"
          aria-label={`Delete chat thread: ${thread.title}`}
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
