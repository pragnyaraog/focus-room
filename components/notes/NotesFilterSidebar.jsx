"use client";

import React from 'react';
import { FileText, Pin, Share2 } from 'lucide-react';

export default function NotesFilterSidebar({
  activeFilter,
  onChangeFilter,
  counts = {},
  subjects = [],
  isOpen = true
}) {
  if (!isOpen) return null;

  const mainFilters = [
    { id: 'all', label: 'All Notes', icon: FileText, count: counts.all || 0, color: 'text-[#9E9B9A]' },
    { id: 'pinned', label: 'Pinned', icon: Pin, count: counts.pinned || 0, color: 'text-[#D9A441]' },
    { id: 'shared', label: 'Shared with me', icon: Share2, count: counts.shared || 0, color: 'text-[#22C55E]' }
  ];

  return (
    <aside className="w-full lg:w-[220px] bg-[#1D1D22] border border-[#2A2D33] rounded-xl p-4 shrink-0 flex flex-col space-y-5">
      {/* Main categories */}
      <div className="space-y-1">
        {mainFilters.map((filter) => {
          const Icon = filter.icon;
          const isActive = activeFilter === filter.id;
          return (
            <button
              key={filter.id}
              onClick={() => onChangeFilter(filter.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150 border-l-[3px] text-left outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]
                ${isActive
                  ? 'bg-[#B36357]/10 border-[#B36357] text-[#FDFDFD]'
                  : 'border-transparent text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04]'
                }`}
            >
              <div className="flex items-center gap-2.5">
                <Icon className={`w-3.5 h-3.5 shrink-0 ${filter.id === 'pinned' && isActive ? 'text-[#D9A441] fill-[#D9A441]' : filter.color}`} />
                <span>{filter.label}</span>
              </div>
              <span className="text-[10px] text-[#737171] bg-[#0D0F12] px-1.5 py-0.5 rounded">
                {filter.count}
              </span>
            </button>
          );
        })}
      </div>

      {subjects.length > 0 && <><div className="border-t border-[#2A2D33]" />
      <div className="space-y-2">
        <h3 className="text-[10px] font-bold text-[#737171] uppercase tracking-wider px-3">
          Subjects
        </h3>
        <div className="space-y-1">
          {subjects.map((subj) => {
            const filterId = `subject-${subj.name}`;
            const isActive = activeFilter === filterId;
            return (
              <button
                key={subj.name}
                onClick={() => onChangeFilter(filterId)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150 border-l-[3px] text-left outline-none focus-visible:ring-1 focus-visible:ring-[#B36357]
                  ${isActive
                    ? 'bg-[#B36357]/10 border-[#B36357] text-[#FDFDFD]'
                    : 'border-transparent text-[#9E9B9A] hover:text-[#FDFDFD] hover:bg-white/[0.04]'
                  }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: subj.color }}
                  />
                  <span className="truncate">{subj.name}</span>
                </div>
                <span className="text-[10px] text-[#737171] bg-[#0D0F12] px-1.5 py-0.5 rounded">
                  {subj.count}
                </span>
              </button>
            );
          })}
        </div>
      </div></>}
    </aside>
  );
}
